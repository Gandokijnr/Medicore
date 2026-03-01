-- Enable UUID generation
create extension if not exists "pgcrypto";

-- Roles enum
do $$ begin
  create type public.user_role as enum ('admin', 'doctor', 'nurse', 'accountant');
exception
  when duplicate_object then null;
end $$;

-- Patient status enum
do $$ begin
  create type public.patient_status as enum ('admitted', 'discharged', 'recovered');
exception
  when duplicate_object then null;
end $$;

-- Medical record status enum
do $$ begin
  create type public.medical_record_status as enum ('ongoing', 'recovered');
exception
  when duplicate_object then null;
end $$;

-- Bill status enum
do $$ begin
  create type public.bill_status as enum ('paid', 'partial', 'unpaid');
exception
  when duplicate_object then null;
end $$;

-- 1) Tenants (Hospitals)
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  hospital_name text not null,
  address text,
  phone text,
  email text,
  created_at timestamptz not null default now()
);

-- 2) Users (Profile linked to auth.users)
-- NOTE: id references auth.users.id
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  full_name text not null,
  email text not null,
  role public.user_role not null default 'doctor',
  phone text,
  created_at timestamptz not null default now(),
  unique (tenant_id, email)
);

create index if not exists users_tenant_id_idx on public.users(tenant_id);

-- 3) Patients
create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  full_name text not null,
  age int,
  gender text,
  phone text,
  address text,
  status public.patient_status not null default 'admitted',
  created_at timestamptz not null default now()
);

create index if not exists patients_tenant_id_idx on public.patients(tenant_id);

-- 4) Medical Records
create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  patient_id uuid not null references public.patients(id) on delete cascade,
  sickness text,
  diagnosis text,
  treatment_plan text,
  doctor_id uuid references public.users(id) on delete set null,
  status public.medical_record_status not null default 'ongoing',
  created_at timestamptz not null default now()
);

create index if not exists medical_records_tenant_id_idx on public.medical_records(tenant_id);
create index if not exists medical_records_patient_id_idx on public.medical_records(patient_id);

-- 5) Billing
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  patient_id uuid not null references public.patients(id) on delete restrict,
  total_amount numeric(12,2) not null default 0,
  amount_paid numeric(12,2) not null default 0,
  balance numeric(12,2) generated always as (total_amount - amount_paid) stored,
  status public.bill_status not null default 'unpaid',
  created_at timestamptz not null default now()
);

create index if not exists bills_tenant_id_idx on public.bills(tenant_id);
create index if not exists bills_patient_id_idx on public.bills(patient_id);

-- 6) Payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  bill_id uuid not null references public.bills(id) on delete cascade,
  amount numeric(12,2) not null,
  payment_method text,
  created_at timestamptz not null default now()
);

create index if not exists payments_tenant_id_idx on public.payments(tenant_id);
create index if not exists payments_bill_id_idx on public.payments(bill_id);

create or replace function public.current_user_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id
  from public.users
  where id = auth.uid()
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.users
  where id = auth.uid()
$$;

revoke all on function public.current_user_tenant_id() from public;
revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_tenant_id() to authenticated;
grant execute on function public.current_user_role() to authenticated;

alter table public.users enable row level security;
alter table public.patients enable row level security;
alter table public.medical_records enable row level security;
alter table public.bills enable row level security;
alter table public.payments enable row level security;
alter table public.tenants enable row level security;

-- Tenant isolation (generic pattern)
drop policy if exists users_same_tenant_select on public.users;
create policy users_same_tenant_select
on public.users for select
to authenticated
using (tenant_id = public.current_user_tenant_id());

drop policy if exists patients_same_tenant_select on public.patients;
create policy patients_same_tenant_select
on public.patients for select
to authenticated
using (tenant_id = public.current_user_tenant_id());

drop policy if exists medical_records_same_tenant_select on public.medical_records;
create policy medical_records_same_tenant_select
on public.medical_records for select
to authenticated
using (tenant_id = public.current_user_tenant_id());

drop policy if exists bills_same_tenant_select on public.bills;
create policy bills_same_tenant_select
on public.bills for select
to authenticated
using (tenant_id = public.current_user_tenant_id());

drop policy if exists payments_same_tenant_select on public.payments;
create policy payments_same_tenant_select
on public.payments for select
to authenticated
using (tenant_id = public.current_user_tenant_id());

drop policy if exists tenants_same_tenant_select on public.tenants;
create policy tenants_same_tenant_select
on public.tenants for select
to authenticated
using (id = public.current_user_tenant_id());

-- USERS (admin can manage users in tenant)
drop policy if exists users_admin_all on public.users;
create policy users_admin_all
on public.users for all
to authenticated
using (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() = 'admin'
)
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() = 'admin'
);

create policy patients_medical_write
on public.patients for insert
to authenticated
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','doctor','nurse')
);

drop policy if exists patients_medical_update on public.patients;
create policy patients_medical_update
on public.patients for update
to authenticated
using (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','doctor','nurse')
)
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','doctor','nurse')
);

drop policy if exists medical_records_doctor_insert on public.medical_records;
create policy medical_records_doctor_insert
on public.medical_records for insert
to authenticated
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','doctor')
);

drop policy if exists medical_records_doctor_update on public.medical_records;
create policy medical_records_doctor_update
on public.medical_records for update
to authenticated
using (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','doctor')
)
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','doctor')
);

drop policy if exists bills_finance_write on public.bills;
create policy bills_finance_write
on public.bills for insert
to authenticated
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','accountant')
);

drop policy if exists bills_finance_update on public.bills;
create policy bills_finance_update
on public.bills for update
to authenticated
using (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','accountant')
)
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','accountant')
);

drop policy if exists payments_finance_write on public.payments;
create policy payments_finance_write
on public.payments for insert
to authenticated
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','accountant')
);

drop policy if exists payments_finance_update on public.payments;
create policy payments_finance_update
on public.payments for update
to authenticated
using (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','accountant')
)
with check (
  tenant_id = public.current_user_tenant_id()
  and public.current_user_role() in ('admin','accountant')
);

-- 1) Generic helper: assert a referenced row exists with same tenant_id
create or replace function public.assert_same_tenant(
  p_tenant_id uuid,
  p_table regclass,
  p_id uuid,
  p_fk_name text
)
returns void
language plpgsql
stable
as $$
declare
  ok boolean;
begin
  -- allow null references (optional FKs)
  if p_id is null then
    return;
  end if;

  execute format('select exists(select 1 from %s where id = $1 and tenant_id = $2)', p_table)
    into ok
    using p_id, p_tenant_id;

  if not ok then
    raise exception 'Tenant mismatch: % references %.id=% is not in tenant %',
      p_fk_name, p_table::text, p_id, p_tenant_id
      using errcode = '23514';
  end if;
end;
$$;

-- 2) medical_records: patient_id + doctor_id must match tenant
create or replace function public.trg_medical_records_tenant_check()
returns trigger
language plpgsql
as $$
begin
  perform public.assert_same_tenant(new.tenant_id, 'public.patients'::regclass, new.patient_id, 'medical_records.patient_id');
  perform public.assert_same_tenant(new.tenant_id, 'public.users'::regclass, new.doctor_id, 'medical_records.doctor_id');
  return new;
end;
$$;

drop trigger if exists medical_records_tenant_check on public.medical_records;
create trigger medical_records_tenant_check
before insert or update of tenant_id, patient_id, doctor_id
on public.medical_records
for each row
execute function public.trg_medical_records_tenant_check();

-- 3) bills: patient_id must match tenant
create or replace function public.trg_bills_tenant_check()
returns trigger
language plpgsql
as $$
begin
  perform public.assert_same_tenant(new.tenant_id, 'public.patients'::regclass, new.patient_id, 'bills.patient_id');
  return new;
end;
$$;

drop trigger if exists bills_tenant_check on public.bills;
create trigger bills_tenant_check
before insert or update of tenant_id, patient_id
on public.bills
for each row
execute function public.trg_bills_tenant_check();

-- 4) payments: bill_id must match tenant
create or replace function public.trg_payments_tenant_check()
returns trigger
language plpgsql
as $$
begin
  perform public.assert_same_tenant(new.tenant_id, 'public.bills'::regclass, new.bill_id, 'payments.bill_id');
  return new;
end;
$$;

drop trigger if exists payments_tenant_check on public.payments;
create trigger payments_tenant_check
before insert or update of tenant_id, bill_id
on public.payments
for each row
execute function public.trg_payments_tenant_check();
