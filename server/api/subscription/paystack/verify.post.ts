import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import { getSupabaseAdmin } from "~~/server/utils/supabaseAdmin";

type PaystackVerifyResponse = {
  status: boolean;
  message: string;
  data?: {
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
  const supabaseUrl = config.public.supabaseUrl;
  const supabaseAnonKey = config.public.supabaseAnonKey;
  const paystackSecretKey = config.paystackSecretKey;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw createError({
      statusCode: 500,
      statusMessage: "Missing Supabase runtime config",
    });
  }

  if (!paystackSecretKey) {
    throw createError({
      statusCode: 500,
      statusMessage: "Missing PAYSTACK_SECRET_KEY",
    });
  }

  const body = await readBody<{ reference?: string }>(event);
  const reference = body?.reference;

  if (!reference) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required field: reference",
    });
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        const cookies = parseCookies(event);
        return Object.entries(cookies).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(cookies) {
        for (const cookie of cookies) {
          setCookie(event, cookie.name, cookie.value, cookie.options);
        }
      },
    },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("tenant_id, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !profile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  if (profile.role !== "admin") {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admin can verify subscription payments",
    });
  }

  const verifyRes = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
      },
    },
  );

  const verifyJson = (await verifyRes.json()) as PaystackVerifyResponse;

  if (!verifyRes.ok || !verifyJson?.status || !verifyJson.data) {
    throw createError({
      statusCode: 502,
      statusMessage: verifyJson?.message || "Failed to verify Paystack payment",
    });
  }

  if (verifyJson.data.status !== "success") {
    throw createError({
      statusCode: 400,
      statusMessage: "Payment not successful",
    });
  }

  const metadata = verifyJson.data.metadata || {};
  const tenantId = metadata.tenant_id;
  const subscriptionId = metadata.subscription_id;
  const billingPeriodStart = metadata.billing_period_start;
  const billingPeriodEnd = metadata.billing_period_end;

  if (
    !tenantId ||
    !subscriptionId ||
    !billingPeriodStart ||
    !billingPeriodEnd ||
    tenantId !== profile.tenant_id
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid subscription metadata",
    });
  }

  const amountPaid = Number(verifyJson.data.amount) / 100;
  if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid payment amount",
    });
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { data: existing } = await supabaseAdmin
    .from("subscription_payments")
    .select("id")
    .eq("paystack_reference", reference)
    .maybeSingle();

  if (existing?.id) {
    return { success: true, duplicate: true, payment_id: existing.id };
  }

  const { data: periodPayment } = await supabaseAdmin
    .from("subscription_payments")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("billing_period_start", billingPeriodStart)
    .maybeSingle();

  if (periodPayment?.id) {
    return { success: true, duplicate: true, payment_id: periodPayment.id };
  }

  const { data: subscription, error: subError } = await supabaseAdmin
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

  const { data: payment, error: insertError } = await supabaseAdmin
    .from("subscription_payments")
    .insert({
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      amount_paid: amountPaid,
      payment_method: "paystack",
      payment_date: verifyJson.data.paid_at || new Date().toISOString(),
      billing_period_start: billingPeriodStart,
      billing_period_end: billingPeriodEnd,
      recorded_by: null,
      notes: "Paystack payment",
      paystack_reference: reference,
      paystack_transaction_id: verifyJson.data.id,
      paystack_status: verifyJson.data.status,
    })
    .select("id")
    .single();

  if (insertError) {
    throw createError({ statusCode: 500, statusMessage: insertError.message });
  }

  const { error: subUpdateError } = await supabaseAdmin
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

  return { success: true, payment_id: payment.id };
});
