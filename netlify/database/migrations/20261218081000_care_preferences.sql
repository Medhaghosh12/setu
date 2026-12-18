-- Existing accounts opt into saved preferences. Identity remains the owner.
alter table profiles
  add column care_settings jsonb check (jsonb_typeof(care_settings) = 'object'),
  add column settings_revision integer not null default 0;

alter table hospital_enquiries add column favourite boolean not null default false;
create index favourite_shortlists on hospital_enquiries(request_id) where favourite;
