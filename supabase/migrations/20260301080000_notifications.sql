-- Notifications table for user notifications

-- Notification type enum
do $$ begin
  create type public.notification_type as enum (
    'new_patient',
    'new_medical_record',
    'bill_created',
    'payment_received',
    'patient_discharged',
    'system'
  );
exception
  when duplicate_object then null;
end $$;

-- Notifications table
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  message text not null,
  type public.notification_type not null default 'system',
  read boolean not null default false,
  link text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- Indexes for performance
create index if not exists notifications_user_id_idx on public.notifications(user_id);
create index if not exists notifications_tenant_id_idx on public.notifications(tenant_id);
create index if not exists notifications_read_idx on public.notifications(read) where not read;
create index if not exists notifications_created_at_idx on public.notifications(created_at desc);

-- RLS policies
alter table public.notifications enable row level security;

-- Users can only see their own notifications
create policy "Users can view own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

-- Users can update read status of their own notifications
create policy "Users can update own notifications"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid());

-- Function to create notification (for use in triggers)
create or replace function public.create_notification(
  p_user_id uuid,
  p_title text,
  p_message text,
  p_type public.notification_type default 'system',
  p_link text default null,
  p_metadata jsonb default null
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_tenant_id uuid;
  v_notification_id uuid;
begin
  -- Get tenant_id from user
  select tenant_id into v_tenant_id
  from public.users
  where id = p_user_id;

  if v_tenant_id is null then
    raise exception 'User not found or has no tenant';
  end if;

  insert into public.notifications (
    tenant_id,
    user_id,
    title,
    message,
    type,
    link,
    metadata
  ) values (
    v_tenant_id,
    p_user_id,
    p_title,
    p_message,
    p_type,
    p_link,
    p_metadata
  ) returning id into v_notification_id;

  return v_notification_id;
end;
$$;

-- Function to create notification for all users in tenant
create or replace function public.create_notification_for_tenant(
  p_tenant_id uuid,
  p_title text,
  p_message text,
  p_type public.notification_type default 'system',
  p_link text default null,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
as $$
begin
  insert into public.notifications (
    tenant_id,
    user_id,
    title,
    message,
    type,
    link,
    metadata
  )
  select
    p_tenant_id,
    id,
    p_title,
    p_message,
    p_type,
    p_link,
    p_metadata
  from public.users
  where tenant_id = p_tenant_id;
end;
$$;

-- Grant execute permissions
grant execute on function public.create_notification(uuid, text, text, public.notification_type, text, jsonb) to authenticated;
grant execute on function public.create_notification_for_tenant(uuid, text, text, public.notification_type, text, jsonb) to authenticated;

-- Triggers to auto-create notifications on key events

-- Trigger when new patient is admitted
create or replace function public.notify_new_patient()
returns trigger
language plpgsql
security definer
as $$
begin
  perform public.create_notification_for_tenant(
    NEW.tenant_id,
    'New Patient Admitted',
    NEW.full_name || ' has been admitted',
    'new_patient',
    '/patients',
    jsonb_build_object('patient_id', NEW.id, 'patient_name', NEW.full_name)
  );
  return NEW;
end;
$$;

drop trigger if exists on_patient_created on public.patients;
create trigger on_patient_created
  after insert on public.patients
  for each row
  execute function public.notify_new_patient();

-- Trigger when bill is created
create or replace function public.notify_bill_created()
returns trigger
language plpgsql
security definer
as $$
declare
  v_patient_name text;
  v_patient_id uuid;
begin
  select full_name, id into v_patient_name, v_patient_id
  from public.patients
  where id = NEW.patient_id;

  perform public.create_notification_for_tenant(
    NEW.tenant_id,
    'New Bill Created',
    'Bill of ₦' || NEW.total_amount || ' created for ' || v_patient_name,
    'bill_created',
    '/billing',
    jsonb_build_object('bill_id', NEW.id, 'amount', NEW.total_amount, 'patient_name', v_patient_name)
  );
  return NEW;
end;
$$;

drop trigger if exists on_bill_created on public.bills;
create trigger on_bill_created
  after insert on public.bills
  for each row
  execute function public.notify_bill_created();

-- Trigger when payment is received
create or replace function public.notify_payment_received()
returns trigger
language plpgsql
security definer
as $$
declare
  v_bill record;
  v_patient_name text;
begin
  select b.*, p.full_name as patient_name
  into v_bill
  from public.bills b
  join public.patients p on p.id = b.patient_id
  where b.id = NEW.bill_id;

  perform public.create_notification_for_tenant(
    NEW.tenant_id,
    'Payment Received',
    'Payment of ₦' || NEW.amount || ' received for ' || v_bill.patient_name,
    'payment_received',
    '/billing',
    jsonb_build_object('payment_id', NEW.id, 'amount', NEW.amount, 'patient_name', v_bill.patient_name)
  );
  return NEW;
end;
$$;

drop trigger if exists on_payment_received on public.payments;
create trigger on_payment_received
  after insert on public.payments
  for each row
  execute function public.notify_payment_received();
