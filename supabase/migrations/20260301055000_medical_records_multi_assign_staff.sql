alter table if exists public.medical_records
  add column if not exists doctor_ids uuid[] not null default '{}'::uuid[],
  add column if not exists nurse_ids uuid[] not null default '{}'::uuid[];

update public.medical_records
set doctor_ids = array[doctor_id]
where doctor_id is not null and (doctor_ids is null or cardinality(doctor_ids) = 0);
