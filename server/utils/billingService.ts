import { getSupabaseAdmin } from "./supabaseAdmin";
import {
  getTenantSubscription,
  recordSubscriptionPayment,
  formatPrice,
} from "./subscriptionService";

export type BillingSummary = {
  // Current subscription details
  subscription_id: string;
  plan_name: string;
  current_price: number;
  standard_price: number;
  discounted_price: number | null;
  is_discount_active: boolean;
  discount_end_date: string | null;

  // Billing dates
  start_date: string;
  next_billing_date: string;
  days_until_billing: number;

  // Status
  status: "active" | "suspended" | "cancelled";

  // Payment tracking
  total_paid_to_date: number;
  outstanding_amount: number;
  last_payment_date: string | null;

  // Payment history
  recent_payments: Array<{
    id: string;
    amount_paid: number;
    payment_method: string;
    payment_date: string;
    billing_period: string;
  }>;
};

export type PaymentRecordInput = {
  tenant_id: string;
  subscription_id: string;
  amount_paid: number;
  payment_method: string;
  recorded_by: string;
  notes?: string;
};

/**
 * Get comprehensive billing summary for a tenant
 * @param tenantId - The tenant UUID
 * @returns Complete billing information
 */
export async function getBillingSummary(
  tenantId: string,
): Promise<BillingSummary | null> {
  const supabase = getSupabaseAdmin();

  // Get subscription details
  const subscription = await getTenantSubscription(tenantId);
  if (!subscription) {
    return null;
  }

  // Get payment history
  const { data: payments, error: paymentsError } = await supabase
    .from("subscription_payments")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("payment_date", { ascending: false })
    .limit(10);

  if (paymentsError) {
    throw new Error(`Failed to get payments: ${paymentsError.message}`);
  }

  // Calculate totals
  const { data: totalPaidData } = await supabase
    .from("subscription_payments")
    .select("amount_paid")
    .eq("tenant_id", tenantId);

  const totalPaidToDate =
    totalPaidData?.reduce((sum, p) => sum + (p.amount_paid || 0), 0) || 0;

  // Format recent payments
  const recentPayments =
    payments?.map((payment) => ({
      id: payment.id,
      amount_paid: payment.amount_paid,
      payment_method: payment.payment_method,
      payment_date: payment.payment_date,
      billing_period: `${formatBillingPeriod(payment.billing_period_start)} - ${formatBillingPeriod(payment.billing_period_end)}`,
    })) || [];

  // Get last payment date
  const lastPaymentDate = payments?.[0]?.payment_date || null;

  return {
    subscription_id: subscription.id,
    plan_name: subscription.plan_name,
    current_price: subscription.current_price,
    standard_price: subscription.standard_price,
    discounted_price: subscription.discounted_price,
    is_discount_active: subscription.is_discount_active || false,
    discount_end_date: subscription.discount_end_date,
    start_date: subscription.start_date,
    next_billing_date: subscription.next_billing_date,
    days_until_billing: subscription.days_until_billing || 0,
    status: subscription.status,
    total_paid_to_date: totalPaidToDate,
    outstanding_amount: subscription.outstanding_amount || 0,
    last_payment_date: lastPaymentDate,
    recent_payments: recentPayments,
  };
}

/**
 * Process a subscription payment
 * @param paymentData - Payment details
 * @returns Success status and payment ID
 */
export async function processPayment(
  paymentData: PaymentRecordInput,
): Promise<{ success: boolean; paymentId: string; message: string }> {
  try {
    // Validate amount
    const subscription = await getTenantSubscription(paymentData.tenant_id);
    if (!subscription) {
      return {
        success: false,
        paymentId: "",
        message: "Subscription not found",
      };
    }

    // Check if amount matches expected payment
    const expectedAmount = Math.max(subscription.current_price, 40000);
    if (paymentData.amount_paid < expectedAmount) {
      return {
        success: false,
        paymentId: "",
        message: `Payment amount ${formatPrice(paymentData.amount_paid)} is less than required ${formatPrice(expectedAmount)}`,
      };
    }

    // Record the payment
    const paymentId = await recordSubscriptionPayment(
      paymentData.tenant_id,
      paymentData.subscription_id,
      paymentData.amount_paid,
      paymentData.payment_method,
      paymentData.recorded_by,
      paymentData.notes,
    );

    return {
      success: true,
      paymentId,
      message: `Payment of ${formatPrice(paymentData.amount_paid)} recorded successfully`,
    };
  } catch (error: any) {
    return {
      success: false,
      paymentId: "",
      message: error.message || "Failed to process payment",
    };
  }
}

/**
 * Get upcoming billing information
 * @param tenantId - The tenant UUID
 * @returns Upcoming billing details
 */
export async function getUpcomingBilling(tenantId: string): Promise<{
  next_billing_date: string;
  amount_due: number;
  days_remaining: number;
  is_overdue: boolean;
} | null> {
  const subscription = await getTenantSubscription(tenantId);
  if (!subscription) {
    return null;
  }

  const nextBilling = new Date(subscription.next_billing_date);
  const now = new Date();
  const isOverdue = now > nextBilling;
  const daysRemaining = Math.max(
    0,
    Math.ceil((nextBilling.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
  );

  return {
    next_billing_date: subscription.next_billing_date,
    amount_due: subscription.current_price,
    days_remaining: daysRemaining,
    is_overdue: isOverdue,
  };
}

/**
 * Format a billing period date
 * @param dateString - ISO date string
 * @returns Formatted date (e.g., "Jan 2024")
 */
function formatBillingPeriod(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

/**
 * Generate invoice data for a subscription period
 * @param tenantId - The tenant UUID
 * @param periodStart - Billing period start date
 * @param periodEnd - Billing period end date
 * @returns Invoice data
 */
export async function generateInvoice(
  tenantId: string,
  periodStart: string,
  periodEnd: string,
): Promise<{
  invoice_number: string;
  tenant_id: string;
  period_start: string;
  period_end: string;
  plan_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
  discount_applied: number;
  total: number;
  generated_at: string;
} | null> {
  const supabase = getSupabaseAdmin();

  // Get subscription and tenant details
  const { data: subscription, error: subError } = await supabase
    .from("subscriptions")
    .select(
      `
      *,
      tenants:tenant_id (hospital_name)
    `,
    )
    .eq("tenant_id", tenantId)
    .single();

  if (subError || !subscription) {
    return null;
  }

  // Check if payment exists for this period
  const { data: payment } = await supabase
    .from("subscription_payments")
    .select("amount_paid")
    .eq("tenant_id", tenantId)
    .eq("billing_period_start", periodStart)
    .eq("billing_period_end", periodEnd)
    .maybeSingle();

  const unitPrice = subscription.standard_price;
  const quantity = 1;
  const subtotal = unitPrice * quantity;

  // Calculate discount
  let discountApplied = 0;
  if (subscription.discounted_price && subscription.discount_end_date) {
    const periodEndDate = new Date(periodEnd);
    const discountEnd = new Date(subscription.discount_end_date);
    if (periodEndDate <= discountEnd) {
      discountApplied = unitPrice - subscription.discounted_price;
    }
  }

  const total = subtotal - discountApplied;

  // Generate invoice number
  const invoiceNumber = `INV-${tenantId.slice(0, 8).toUpperCase()}-${new Date(periodStart).toISOString().slice(0, 7).replace("-", "")}`;

  return {
    invoice_number: invoiceNumber,
    tenant_id: tenantId,
    period_start: periodStart,
    period_end: periodEnd,
    plan_name: subscription.plan_name,
    unit_price: unitPrice,
    quantity: quantity,
    subtotal: subtotal,
    discount_applied: discountApplied,
    total: total,
    generated_at: new Date().toISOString(),
  };
}

/**
 * Get all invoices for a tenant
 * @param tenantId - The tenant UUID
 * @returns Array of invoice data
 */
export async function getTenantInvoices(tenantId: string): Promise<
  Array<{
    id: string;
    invoice_number: string;
    period: string;
    amount: number;
    status: "paid" | "unpaid";
    due_date: string;
  }>
> {
  const supabase = getSupabaseAdmin();

  // Get subscription to find billing periods
  const subscription = await getTenantSubscription(tenantId);
  if (!subscription) {
    return [];
  }

  // Get payments to determine paid periods
  const { data: payments } = await supabase
    .from("subscription_payments")
    .select(
      "billing_period_start, billing_period_end, amount_paid, payment_date",
    )
    .eq("tenant_id", tenantId)
    .order("payment_date", { ascending: false });

  const invoices: Array<{
    id: string;
    invoice_number: string;
    period: string;
    amount: number;
    status: "paid" | "unpaid";
    due_date: string;
  }> = [];

  // Generate invoices from subscription start to next billing date
  let currentDate = new Date(subscription.start_date);
  const nextBilling = new Date(subscription.next_billing_date);

  while (currentDate < nextBilling) {
    const periodStart = currentDate.toISOString();
    const periodEnd = new Date(
      currentDate.getTime() + 30 * 24 * 60 * 60 * 1000,
    ).toISOString();

    const periodStr = `${formatBillingPeriod(periodStart)} - ${formatBillingPeriod(periodEnd)}`;
    const invoiceNumber = `INV-${tenantId.slice(0, 8).toUpperCase()}-${currentDate.toISOString().slice(0, 7).replace("-", "")}`;

    // Check if this period is paid
    const payment = payments?.find(
      (p) =>
        new Date(p.billing_period_start).toDateString() ===
        new Date(periodStart).toDateString(),
    );

    invoices.push({
      id: invoiceNumber,
      invoice_number: invoiceNumber,
      period: periodStr,
      amount: subscription.current_price,
      status: payment ? "paid" : "unpaid",
      due_date: periodEnd,
    });

    currentDate = new Date(currentDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  }

  return invoices.reverse();
}
