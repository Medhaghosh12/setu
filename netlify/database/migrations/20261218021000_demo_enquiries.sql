-- Identity owns credentials. Roles come from trusted Identity app metadata.
create table profiles (
  id uuid primary key,
  signing_key uuid not null default gen_random_uuid(),
  can_call boolean not null default false,
  created_at timestamptz not null default now()
);

create table search_requests (
  id uuid primary key,
  owner_id uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  source text not null check (source in ('google','directory')),
  preferences jsonb not null check (jsonb_typeof(preferences) = 'object')
);
create index search_owner on search_requests(owner_id,created_at desc);

create table hospital_enquiries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references search_requests(id) on delete cascade,
  position smallint not null check (position between 1 and 5),
  facility_id text not null,
  directory_name text,
  unique(request_id, position),
  unique(request_id, facility_id)
);

-- One attempt per enquiry, even if dispatch times out or the user double clicks.
create table call_usage (
  enquiry_id uuid primary key references hospital_enquiries(id),
  started_at timestamptz not null default now(),
  state text not null check (state in
    ('reserved','submitted','connected','ended','failed','busy','no-answer','uncertain')),
  call_sid text unique,
  session_id text unique,
  last_check timestamptz,
  updated_at timestamptz not null default now()
);
create index usage_age on call_usage(started_at);

create table enquiry_results (
  enquiry_id uuid primary key references call_usage(enquiry_id),
  answers jsonb not null,
  received_at timestamptz not null default now()
);

-- Transaction-scoped lock serialises quota checks across function instances.
-- Use a fresh statement after acquiring it, for a fresh READ COMMITTED snapshot.
create function reserve_demo_call(actor uuid, is_admin boolean, target uuid, daily_limit int)
returns text language plpgsql as $$
begin
  perform pg_advisory_xact_lock(7143025);
  if not exists (
    select 1 from hospital_enquiries h join search_requests r on r.id=h.request_id
    join profiles p on p.id=r.owner_id
    where h.id=target and p.id=actor and (is_admin or p.can_call)
    and r.created_at > now() - interval '1 hour'
    for update of p
  ) then return 'forbidden'; end if;
  if exists(select 1 from call_usage where enquiry_id=target) then return 'duplicate'; end if;
  if exists(select 1 from call_usage where state in ('reserved','submitted','connected','uncertain')
      and started_at > now() - interval '10 minutes') then return 'active'; end if;
  if daily_limit is null or (select count(*) from call_usage
      where started_at >= date_trunc('day',now(),'Asia/Kolkata')) >= least(daily_limit,10)
    then return 'limit'; end if;
  insert into call_usage(enquiry_id,state) values(target,'reserved');
  return 'reserved';
end $$;
