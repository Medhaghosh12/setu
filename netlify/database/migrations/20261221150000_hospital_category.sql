alter table hospital_enquiries add column hospital_type text check(hospital_type in ('Government','Charitable','Private','Nursing homes'));
