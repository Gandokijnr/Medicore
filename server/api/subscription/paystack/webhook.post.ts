import crypto from "node:crypto";
import { getSupabaseAdmin } from "~~/server/utils/supabaseAdmin";

type PaystackWebhookEvent = {
  event: string;
  data: {
    id: number;
    status: string;
    reference: string;
    amount: number;
    paid_at?: string;
    created_at?: string;
    currency?: string;
    metadata?: {
      tenant_id?: string;
      subscription_id?: string;
      billing_period_start?: string;
      billing_period_end?: string;
      purpose?: string;
    };
  };
};

export default defineEventHandler(async (event) => {
  if (event.method !== "POST") {
    throw createError({ statusCode: 405, statusMessage: "Method not allowed" });
  }

  const config = useRuntimeConfig();
  const secret = config.paystackWebhookSecret || config.paystackSecretKey;

  if (!secret) {
    throw createError({
      statusCode: 500,
      statusMessage: "Missing Paystack webhook secret",
    });
  }

  const signature = getHeader(event, "x-paystack-signature");
  const rawBody = (await readRawBody(event)) || "";

  if (!signature) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing Paystack signature",
    });
  }

  const computed = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");
  if (computed !== signature) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid Paystack signature",
    });
  }

  const payload = JSON.parse(rawBody) as PaystackWebhookEvent;

  if (!payload?.event || !payload?.data?.reference) {
    return { received: true };
  }

  if (payload.event !== "charge.success") {
    return { received: true };
  }

  const reference = payload.data.reference;
  const metadata = payload.data.metadata || {};
  const tenantId = metadata.tenant_id;
  const subscriptionId = metadata.subscription_id;
  const billingPeriodStart = metadata.billing_period_start;
  const billingPeriodEnd = metadata.billing_period_end;

  if (
    !tenantId ||
    !subscriptionId ||
    !billingPeriodStart ||
    !billingPeriodEnd
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing subscription metadata",
    });
  }

  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from("subscription_payments")
    .select("id")
    .eq("paystack_reference", reference)
    .maybeSingle();

  if (existing?.id) {
    return { received: true, duplicate: true };
  }

  const { data: periodPayment } = await supabase
    .from("subscription_payments")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("billing_period_start", billingPeriodStart)
    .maybeSingle();

  if (periodPayment?.id) {
    return { received: true, duplicate: true };
  }

  const amountPaid = Number(payload.data.amount) / 100;
  if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid payment amount",
    });
  }

  // Server-side enforcement: do not accept anything less than ₦40,000
  if (amountPaid < 40000) {
    throw createError({
      statusCode: 400,
      statusMessage: "Payment amount below minimum subscription fee",
    });
  }

  // Also ensure amountPaid is not less than the subscription expected amount
  const { data: subscription, error: subError } = await supabase
    .from("subscriptions")
    .select("current_price")
    .eq("id", subscriptionId)
    .eq("tenant_id", tenantId)
    .single();

  if (subError || !subscription) {
    throw createError({
      statusCode: 404,
      statusMessage: "Subscription not found",
    });
  }

  const expectedAmount = Math.max(Number(subscription.current_price), 40000);
  if (amountPaid < expectedAmount) {
    throw createError({
      statusCode: 400,
      statusMessage: "Payment amount is less than required subscription fee",
    });
  }

  const { data: payment, error: insertError } = await supabase
    .from("subscription_payments")
    .insert({
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      amount_paid: amountPaid,
      payment_method: "paystack",
      payment_date: payload.data.paid_at || new Date().toISOString(),
      billing_period_start: billingPeriodStart,
      billing_period_end: billingPeriodEnd,
      recorded_by: null,
      notes: "Paystack payment",
      paystack_reference: reference,
      paystack_transaction_id: payload.data.id,
      paystack_status: payload.data.status,
    })
    .select("id")
    .single();

  if (insertError) {
    throw createError({ statusCode: 500, statusMessage: insertError.message });
  }

  const { error: subUpdateError } = await supabase
    .from("subscriptions")
    .update({
      status: "active",
      next_billing_date: new Date(
        new Date(billingPeriodEnd).getTime() + 30 * 24 * 60 * 60 * 1000,
      ).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", subscriptionId)
    .eq("tenant_id", tenantId);

  if (subUpdateError) {
    throw createError({
      statusCode: 500,
      statusMessage: subUpdateError.message,
    });
  }

  return { received: true, payment_id: payment.id };
});
