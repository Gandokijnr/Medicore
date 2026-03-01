import { getSupabaseAdmin } from "./supabaseAdmin";

export type SubscriptionStatus = "active" | "suspended" | "cancelled";

export type Subscription = {
  id: string;
  tenant_id: string;
  plan_name: string;
  standard_price: number;
  discounted_price: number | null;
  discount_end_date: string | null;
  current_price: number;
  status: SubscriptionStatus;
  start_date: string;
  next_billing_date: string;
  created_at: string;
  updated_at: string;
  // Calculated fields
  days_until_billing?: number;
  is_discount_active?: boolean;
  outstanding_amount?: number;
};

export type SubscriptionPayment = {
  id: string;
  tenant_id: string;
  subscription_id: string;
  amount_paid: number;
  payment_method: string;
  payment_date: string;
  billing_period_start: string;
  billing_period_end: string;
  recorded_by: string | null;
  notes: string | null;
  created_at: string;
};

/**
 * Create a new subscription for a tenant
 * @param tenantId - The tenant UUID
 * @param isEarlyAdopter - Whether this is the first clinic with early adopter pricing
 * @returns The created subscription ID
 */
export async function createTenantSubscription(
  tenantId: string,
  isEarlyAdopter: boolean = false,
): Promise<string> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc("create_tenant_subscription", {
    p_tenant_id: tenantId,
    p_is_early_adopter: isEarlyAdopter,
  });

  if (error) {
    throw new Error(`Failed to create subscription: ${error.message}`);
  }

  return data as string;
}

/**
 * Get subscription details for a tenant
 * @param tenantId - The tenant UUID
 * @returns Subscription details with calculated fields
 */
export async function getTenantSubscription(
  tenantId: string,
): Promise<Subscription | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .rpc("get_tenant_subscription", {
      p_tenant_id: tenantId,
    })
    .single();

  if (error || !data) {
    return null;
  }

  return data as Subscription;
}

/**
 * Record a subscription payment
 * @param tenantId - The tenant UUID
 * @param subscriptionId - The subscription UUID
 * @param amountPaid - Amount paid
 * @param paymentMethod - Payment method description
 * @param recordedBy - User ID who recorded the payment
 * @param notes - Optional notes
 * @returns The created payment ID
 */
export async function recordSubscriptionPayment(
  tenantId: string,
  subscriptionId: string,
  amountPaid: number,
  paymentMethod: string,
  recordedBy: string,
  notes?: string,
): Promise<string> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc("record_subscription_payment", {
    p_tenant_id: tenantId,
    p_subscription_id: subscriptionId,
    p_amount_paid: amountPaid,
    p_payment_method: paymentMethod,
    p_recorded_by: recordedBy,
    p_notes: notes || null,
  });

  if (error) {
    throw new Error(`Failed to record payment: ${error.message}`);
  }

  return data as string;
}

/**
 * Check and update subscription status (for scheduled job)
 * This should be called daily via edge function
 * @returns Array of status changes made
 */
export async function checkSubscriptionStatus(): Promise<
  Array<{
    tenant_id: string;
    subscription_id: string;
    old_status: SubscriptionStatus;
    new_status: SubscriptionStatus;
    action_taken: string;
  }>
> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc("check_subscription_status");

  if (error) {
    throw new Error(`Failed to check subscription status: ${error.message}`);
  }

  return (data || []) as Array<{
    tenant_id: string;
    subscription_id: string;
    old_status: SubscriptionStatus;
    new_status: SubscriptionStatus;
    action_taken: string;
  }>;
}

/**
 * Get payment history for a tenant
 * @param tenantId - The tenant UUID
 * @param limit - Maximum number of records to return
 * @returns Array of subscription payments
 */
export async function getSubscriptionPaymentHistory(
  tenantId: string,
  limit: number = 50,
): Promise<SubscriptionPayment[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("subscription_payments")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("payment_date", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to get payment history: ${error.message}`);
  }

  return (data || []) as SubscriptionPayment[];
}

/**
 * Check if a tenant has an active subscription
 * @param tenantId - The tenant UUID
 * @returns Boolean indicating if subscription is active
 */
export async function hasActiveSubscription(
  tenantId: string,
): Promise<boolean> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("subscriptions")
    .select("status")
    .eq("tenant_id", tenantId)
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to check subscription: ${error.message}`);
  }

  return !!data;
}

/**
 * Suspend a tenant's subscription
 * @param tenantId - The tenant UUID
 * @param reason - Reason for suspension
 */
export async function suspendSubscription(
  tenantId: string,
  reason?: string,
): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { error } = await supabase
    .from("subscriptions")
    .update({
      status: "suspended",
      updated_at: new Date().toISOString(),
    })
    .eq("tenant_id", tenantId);

  if (error) {
    throw new Error(`Failed to suspend subscription: ${error.message}`);
  }
}

/**
 * Reactivate a suspended subscription
 * @param tenantId - The tenant UUID
 */
export async function reactivateSubscription(
  tenantId: string,
): Promise<void> {
  const supabase = getSupabaseAdmin();

  const { error } = await supabase
    .from("subscriptions")
    .update({
      status: "active",
      updated_at: new Date().toISOString(),
      // Reset next billing date to 30 days from now
      next_billing_date: new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000,
      ).toISOString(),
    })
    .eq("tenant_id", tenantId);

  if (error) {
    throw new Error(`Failed to reactivate subscription: ${error.message}`);
  }
}

/**
 * Format price in Naira
 * @param amount - Amount to format
 * @returns Formatted string (e.g., "₦40,000")
 */
export function formatPrice(amount: number): string {
  return `₦${amount.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

/**
 * Calculate days remaining until next billing
 * @param nextBillingDate - Next billing date string
 * @returns Number of days (0 if overdue)
 */
export function getDaysUntilBilling(nextBillingDate: string): number {
  const now = new Date();
  const next = new Date(nextBillingDate);
  const diff = next.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return Math.max(0, days);
}

/**
 * Check if discount is still active
 * @param discountEndDate - Discount end date string
 * @returns Boolean
 */
export function isDiscountActive(discountEndDate: string | null): boolean {
  if (!discountEndDate) return false;
  return new Date() < new Date(discountEndDate);
}
