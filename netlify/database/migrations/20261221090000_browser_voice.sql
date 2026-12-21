create table browser_voice_sessions (
 id uuid primary key default gen_random_uuid(),
 enquiry_id uuid not null references hospital_enquiries(id),
 owner_id uuid not null references profiles(id),
 agent_id text not null,
 conversation_id text unique,
 case_data jsonb not null,
 state text not null check(state in ('reserved','connected','processing','done','failed','uncertain')),
 active boolean not null default true,
 lease_until timestamptz not null default now()+interval '5 minutes',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 last_check timestamptz,
 answers jsonb,
 deposit_range jsonb,
 error text
);
create unique index browser_voice_active_owner on browser_voice_sessions(owner_id) where active;
create index browser_voice_enquiry on browser_voice_sessions(enquiry_id,created_at desc,id desc);

create function reserve_browser_voice(actor uuid,is_admin boolean,target uuid,session uuid,agent text,case_snapshot jsonb,daily_limit int)
returns text language plpgsql as $$
begin
 perform pg_advisory_xact_lock(7143026);
 if not exists(select 1 from hospital_enquiries h join search_requests r on r.id=h.request_id
 join profiles p on p.id=r.owner_id where h.id=target and r.owner_id=actor and (is_admin or p.can_call)
 for update of p) then return 'forbidden'; end if;
 update browser_voice_sessions set active=false,state=case when state='processing' then state else 'uncertain' end,updated_at=now()
 where owner_id=actor and active and lease_until<now();
 if exists(select 1 from browser_voice_sessions where owner_id=actor and active) then return 'voice_active'; end if;
 if daily_limit is null or daily_limit<1 or daily_limit>20 or
 (select count(*) from browser_voice_sessions where created_at>=date_trunc('day',now(),'Asia/Kolkata'))>=daily_limit then return 'voice_quota';end if;
 insert into browser_voice_sessions(id,enquiry_id,owner_id,agent_id,case_data,state)
 values(session,target,actor,agent,case_snapshot,'reserved');
 return 'reserved';
end $$;
