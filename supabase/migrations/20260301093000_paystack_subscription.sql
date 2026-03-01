-- Paystack integration support for subscription payments

-- Add Paystack fields to subscription_payments for idempotency/audit
alter table public.subscription_payments
  add column if not exists paystack_reference text,
  add column if not exists paystack_transaction_id bigint,
  add column if not exists paystack_status text;

-- Ensure Paystack reference is unique when present
create unique index if not exists subscription_payments_paystack_reference_ux
  on public.subscription_payments(paystack_reference)
  where paystack_reference is not null;

-- Update record_subscription_payment to allow system/webhook recording without a user
create or replace function public.record_subscription_payment(
  p_tenant_id uuid,
  p_subscription_id uuid,
  p_amount_paid numeric(12,2),
  p_payment_method text,
  p_recorded_by uuid default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_payment_id uuid;
  v_subscription record;
  v_billing_period_start timestamptz;
  v_billing_period_end timestamptz;
begin
  -- Get subscription details
  select * into v_subscription
  from public.subscriptions
  where id = p_subscription_id and tenant_id = p_tenant_id;

  if v_subscription is null then
    raise exception 'Subscription not found';
  end if;

  -- Calculate billing period
  v_billing_period_start := v_subscription.next_billing_date - interval '30 days';
  v_billing_period_end := v_subscription.next_billing_date;

  -- Check if payment already exists for this period
  if exists (
    select 1 from public.subscription_payments
    where tenant_id = p_tenant_id
    and billing_period_start = v_billing_period_start
  ) then
    raise exception 'Payment already recorded for this billing period';
  end if;

  -- Insert payment record
  insert into public.subscription_payments (
    tenant_id,
    subscription_id,
    amount_paid,
    payment_method,
    payment_date,
    billing_period_start,
    billing_period_end,
    recorded_by,
    notes
  ) values (
    p_tenant_id,
    p_subscription_id,
    p_amount_paid,
    p_payment_method,
    now(),
    v_billing_period_start,
    v_billing_period_end,
    p_recorded_by,
    p_notes
  ) returning id into v_payment_id;

  -- Update subscription next billing date and status
  update public.subscriptions
  set 
    next_billing_date = next_billing_date + interval '30 days',
    status = 'active',
    updated_at = now()
  where id = p_subscription_id;

  return v_payment_id;
end;
$$;

-- Re-grant execute permission
grant execute on function public.record_subscription_payment(uuid, uuid, numeric, text, uuid, text) to authenticated;
