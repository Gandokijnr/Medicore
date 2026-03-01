import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import {
  getTenantSubscription,
  getSubscriptionPaymentHistory,
  createTenantSubscription,
  formatPrice,
} from "../../utils/subscriptionService";
import { getBillingSummary } from "../../utils/billingService";

export default defineEventHandler(async (event) => {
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
    .select("tenant_id, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !profile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  const method = event.method;

  // GET - Retrieve subscription details and billing summary
  if (method === "GET") {
    try {
      const subscription = await getTenantSubscription(profile.tenant_id);
      const billingSummary = await getBillingSummary(profile.tenant_id);

      if (!subscription) {
        return {
          subscription: null,
          billing: null,
          message: "No subscription found",
        };
      }

      return {
        subscription: {
          ...subscription,
          formatted_price: formatPrice(subscription.current_price),
        },
        billing: billingSummary,
        user_role: profile.role,
        can_manage_subscription: profile.role === "admin",
      };
    } catch (error: any) {
      throw createError({
        statusCode: 500,
        statusMessage: error.message || "Failed to retrieve subscription",
      });
    }
  }

  // POST - Create subscription (only for admin during onboarding)
  if (method === "POST") {
    // Only admin can create subscriptions
    if (profile.role !== "admin") {
      throw createError({
        statusCode: 403,
        statusMessage: "Only admin can create subscriptions",
      });
    }

    const body = await readBody(event);
    const { isEarlyAdopter } = body;

    try {
      const subscriptionId = await createTenantSubscription(
        profile.tenant_id,
        isEarlyAdopter || false,
      );

      return {
        success: true,
        subscription_id: subscriptionId,
        message: "Subscription created successfully",
      };
    } catch (error: any) {
      throw createError({
        statusCode: 500,
        statusMessage: error.message || "Failed to create subscription",
      });
    }
  }

  throw createError({
    statusCode: 405,
    statusMessage: "Method not allowed",
  });
});
