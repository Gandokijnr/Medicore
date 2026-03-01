import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import { getTenantSubscription } from "../../utils/subscriptionService";
import { processPayment } from "../../utils/billingService";

export default defineEventHandler(async (event) => {
  // Only allow POST for payments
  if (event.method !== "POST") {
    throw createError({
      statusCode: 405,
      statusMessage: "Method not allowed",
    });
  }

  const config = useRuntimeConfig();
  const supabaseUrl = config.public.supabaseUrl;
  const supabaseAnonKey = config.public.supabaseAnonKey;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw createError({
      statusCode: 500,
      statusMessage: "Missing Supabase runtime config",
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

  // Get current user
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  // Get user profile
  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("tenant_id, role, id")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !profile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  // Only admin can record payments
  if (profile.role !== "admin") {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admin can record subscription payments",
    });
  }

  const body = await readBody(event);
  const { amount_paid, payment_method, notes } = body;

  // Validate required fields
  if (!payment_method) {
    throw createError({
      statusCode: 400,
      statusMessage: "Missing required fields: payment_method",
    });
  }

  // Get subscription
  const subscription = await getTenantSubscription(profile.tenant_id);
  if (!subscription) {
    throw createError({
      statusCode: 404,
      statusMessage: "Subscription not found",
    });
  }

  const serverMinimum = 40000;
  const expectedAmount = Math.max(
    Number(subscription.current_price),
    serverMinimum,
  );

  // Amount is server-defined. If a value is provided, validate it; otherwise default to expected.
  const paymentAmount =
    amount_paid === undefined || amount_paid === null || amount_paid === ""
      ? expectedAmount
      : parseFloat(amount_paid);

  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid payment amount",
    });
  }

  // Process payment
  const result = await processPayment({
    tenant_id: profile.tenant_id,
    subscription_id: subscription.id,
    amount_paid: paymentAmount,
    payment_method: payment_method,
    recorded_by: profile.id,
    notes: notes || "Manual payment recording",
  });

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: result.message,
    });
  }

  return {
    success: true,
    payment_id: result.paymentId,
    message: result.message,
  };
});
