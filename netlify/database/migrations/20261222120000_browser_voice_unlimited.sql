-- Zero disables the daily browser demo cap; ownership and active leases still apply.
-- The existing telephone calling permissions are unchanged.
create or replace function reserve_browser_voice(actor uuid,is_admin boolean,target uuid,session uuid,agent text,case_snapshot jsonb,daily_limit int)
returns text language plpgsql as $$
begin
 perform pg_advisory_xact_lock(7143026);
 if not exists(select 1 from hospital_enquiries h join search_requests r on r.id=h.request_id
 join profiles p on p.id=r.owner_id where h.id=target and r.owner_id=actor
 for update of p) then return 'forbidden'; end if;
 update browser_voice_sessions set active=false,state=case when state='processing' then state else 'uncertain' end,updated_at=now()
 where owner_id=actor and active and lease_until<now();
 if exists(select 1 from browser_voice_sessions where owner_id=actor and active) then return 'voice_active'; end if;
 if daily_limit is null or daily_limit<0 or
 (daily_limit>0 and (select count(*) from browser_voice_sessions where created_at>=date_trunc('day',now(),'Asia/Kolkata'))>=daily_limit) then return 'voice_quota';end if;
 insert into browser_voice_sessions(id,enquiry_id,owner_id,agent_id,case_data,state)
 values(session,target,actor,agent,case_snapshot,'reserved');
 return 'reserved';
end $$;
