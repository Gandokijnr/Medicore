-- Subscription Management Module for SaaS HMS
-- Standard Price: ₦40,000/month
-- Early Adopter Price: ₦30,000/month for first 3 months

-- Subscription status enum
do $$ begin
  create type public.subscription_status as enum ('active', 'suspended', 'cancelled');
exception
  when duplicate_object then null;
end $$;

-- 1) Subscriptions table
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  plan_name text not null default 'Standard',
  standard_price numeric(12,2) not null default 40000.00,
  discounted_price numeric(12,2),
  discount_end_date timestamptz,
  current_price numeric(12,2) not null default 40000.00,
  status public.subscription_status not null default 'active',
  start_date timestamptz not null default now(),
  next_billing_date timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  -- Ensure one subscription per tenant
  unique (tenant_id)
);

-- Indexes for subscriptions
create index if not exists subscriptions_tenant_id_idx on public.subscriptions(tenant_id);
create index if not exists subscriptions_status_idx on public.subscriptions(status);
create index if not exists subscriptions_next_billing_date_idx on public.subscriptions(next_billing_date);
create index if not exists subscriptions_discount_end_date_idx on public.subscriptions(discount_end_date);

-- 2) Subscription Payments table
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  subscription_id uuid not null references public.subscriptions(id) on delete restrict,
  amount_paid numeric(12,2) not null,
  payment_method text,
  payment_date timestamptz not null default now(),
  billing_period_start timestamptz not null,
  billing_period_end timestamptz not null,
  recorded_by uuid references public.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  
  -- Prevent duplicate payments for same billing period
  unique (tenant_id, billing_period_start)
);

-- Indexes for subscription_payments
create index if not exists subscription_payments_tenant_id_idx on public.subscription_payments(tenant_id);
create index if not exists subscription_payments_subscription_id_idx on public.subscription_payments(subscription_id);
create index if not exists subscription_payments_payment_date_idx on public.subscription_payments(payment_date desc);

-- Enable RLS on subscription tables
alter table public.subscriptions enable row level security;
alter table public.subscription_payments enable row level security;

-- RLS Policies for subscriptions

-- Users can view their own tenant's subscription (all roles)
create policy "Users can view own subscription"
  on public.subscriptions for select
  to authenticated
  using (tenant_id = public.current_user_tenant_id());

-- Only admins can update subscription (but limited fields)
create policy "Admins can update own subscription"
  on public.subscriptions for update
  to authenticated
  using (
    tenant_id = public.current_user_tenant_id() 
    and public.current_user_role() = 'admin'
  );

-- RLS Policies for subscription_payments

-- Users can view their own tenant's payment history (all roles)
create policy "Users can view own payment history"
  on public.subscription_payments for select
  to authenticated
  using (tenant_id = public.current_user_tenant_id());

-- Only admins can create subscription payments
create policy "Admins can create subscription payments"
  on public.subscription_payments for insert
  to authenticated
  with check (
    tenant_id = public.current_user_tenant_id()
    and public.current_user_role() = 'admin'
  );

-- Function to create subscription for new tenant
create or replace function public.create_tenant_subscription(
  p_tenant_id uuid,
  p_is_early_adopter boolean default false
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_subscription_id uuid;
  v_discount_end_date timestamptz;
  v_current_price numeric(12,2);
  v_discounted_price numeric(12,2);
begin
  -- Set pricing based on early adopter status
  if p_is_early_adopter then
    v_discounted_price := 30000.00;
    v_current_price := 30000.00;
    v_discount_end_date := now() + interval '3 months';
  else
    v_discounted_price := null;
    v_current_price := 40000.00;
    v_discount_end_date := null;
  end if;

  insert into public.subscriptions (
    tenant_id,
    plan_name,
    standard_price,
    discounted_price,
    discount_end_date,
    current_price,
    status,
    start_date,
    next_billing_date
  ) values (
    p_tenant_id,
    'Standard',
    40000.00,
    v_discounted_price,
    v_discount_end_date,
    v_current_price,
    'active',
    now(),
    now() + interval '30 days'
  ) returning id into v_subscription_id;

  return v_subscription_id;
end;
$$;

-- Function to record subscription payment
create or replace function public.record_subscription_payment(
  p_tenant_id uuid,
  p_subscription_id uuid,
  p_amount_paid numeric(12,2),
  p_payment_method text,
  p_recorded_by uuid,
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

-- Function to check and update subscription status (called by edge function)
create or replace function public.check_subscription_status()
returns table (
  tenant_id uuid,
  subscription_id uuid,
  old_status public.subscription_status,
  new_status public.subscription_status,
  action_taken text
)
language plpgsql
security definer
as $$
declare
  v_record record;
  v_payment_exists boolean;
begin
  for v_record in 
    select s.id as sub_id, s.tenant_id as ten_id, s.status as current_status, 
           s.next_billing_date, s.current_price, s.discount_end_date
    from public.subscriptions s
    where s.status = 'active'
  loop
    -- Check for price reversion (early adopter discount ended)
    if v_record.discount_end_date is not null 
       and now() > v_record.discount_end_date then
      
      update public.subscriptions
      set 
        current_price = standard_price,
        discounted_price = null,
        discount_end_date = null,
        updated_at = now()
      where id = v_record.sub_id;
      
      return query select 
        v_record.ten_id,
        v_record.sub_id,
        v_record.current_status,
        'active'::public.subscription_status,
        'price_reverted_to_standard'::text;
    end if;

    -- Check for suspension (unpaid after billing date)
    if now() > v_record.next_billing_date then
      -- Check if payment exists for the current period
      select exists (
        select 1 from public.subscription_payments
        where subscription_id = v_record.sub_id
        and billing_period_end = v_record.next_billing_date
      ) into v_payment_exists;

      if not v_payment_exists then
        update public.subscriptions
        set 
          status = 'suspended',
          updated_at = now()
        where id = v_record.sub_id;

        return query select 
          v_record.ten_id,
          v_record.sub_id,
          v_record.current_status,
          'suspended'::public.subscription_status,
          'suspended_for_non_payment'::text;
      end if;
    end if;
  end loop;
  
  return;
end;
$$;

-- Function to get subscription with calculated fields
create or replace function public.get_tenant_subscription(p_tenant_id uuid)
returns table (
  id uuid,
  plan_name text,
  standard_price numeric,
  discounted_price numeric,
  discount_end_date timestamptz,
  current_price numeric,
  status public.subscription_status,
  start_date timestamptz,
  next_billing_date timestamptz,
  days_until_billing integer,
  is_discount_active boolean,
  outstanding_amount numeric
)
language sql
security definer
stable
as $$
  select 
    s.id,
    s.plan_name,
    s.standard_price,
    s.discounted_price,
    s.discount_end_date,
    s.current_price,
    s.status,
    s.start_date,
    s.next_billing_date,
    greatest(0, extract(day from (s.next_billing_date - now()))::integer) as days_until_billing,
    case 
      when s.discount_end_date is not null and now() < s.discount_end_date 
      then true 
      else false 
    end as is_discount_active,
    case 
      when s.status = 'suspended' then s.current_price
      when now() > s.next_billing_date then s.current_price
      else 0
    end as outstanding_amount
  from public.subscriptions s
  where s.tenant_id = p_tenant_id;
$$;

-- Grant execute permissions
grant execute on function public.create_tenant_subscription(uuid, boolean) to authenticated;
grant execute on function public.record_subscription_payment(uuid, uuid, numeric, text, uuid, text) to authenticated;
grant execute on function public.get_tenant_subscription(uuid) to authenticated;

-- Create trigger to update updated_at timestamp
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists update_subscriptions_updated_at on public.subscriptions;
create trigger update_subscriptions_updated_at
  before update on public.subscriptions
  for each row
  execute function public.update_updated_at_column();
