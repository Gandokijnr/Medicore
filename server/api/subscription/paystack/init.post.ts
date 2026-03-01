import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

type PaystackInitResponse = {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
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
      statusMessage: "Only admin can initiate subscription payment",
    });
  }

  const { data: subscription, error: subError } = await supabase
    .from("subscriptions")
    .select("id, tenant_id, current_price, next_billing_date, status")
    .eq("tenant_id", profile.tenant_id)
    .single();

  if (subError || !subscription) {
    throw createError({
      statusCode: 404,
      statusMessage: "Subscription not found",
    });
  }

  const reference = `sub_${subscription.tenant_id}_${Date.now()}`;

  const amountNgn = Math.max(Number(subscription.current_price), 40000);
  const amountInKobo = Math.round(amountNgn * 100);
  if (!Number.isFinite(amountInKobo) || amountInKobo <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid subscription amount",
    });
  }

  const nextBilling = new Date(subscription.next_billing_date);
  const billingPeriodEnd = nextBilling.toISOString();
  const billingPeriodStart = new Date(
    nextBilling.getTime() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const origin = getRequestURL(event).origin;
  const callbackUrl = `${origin}/dashboard/subscription?payment=success&ref=${encodeURIComponent(reference)}`;

  const initPayload = {
    email: userData.user.email,
    amount: amountInKobo,
    reference,
    callback_url: callbackUrl,
    metadata: {
      tenant_id: subscription.tenant_id,
      subscription_id: subscription.id,
      billing_period_start: billingPeriodStart,
      billing_period_end: billingPeriodEnd,
      purpose: "subscription",
    },
  };

  const paystackRes = await fetch(
    "https://api.paystack.co/transaction/initialize",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(initPayload),
    },
  );

  const paystackJson = (await paystackRes.json()) as PaystackInitResponse;

  if (!paystackRes.ok || !paystackJson?.status) {
    throw createError({
      statusCode: 502,
      statusMessage:
        paystackJson?.message || "Failed to initialize Paystack transaction",
    });
  }

  return {
    authorization_url: paystackJson.data.authorization_url,
    reference: paystackJson.data.reference,
  };
});
