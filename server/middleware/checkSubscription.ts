import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import { getTenantSubscription } from "../utils/subscriptionService";

/**
 * Middleware to check subscription status
 * This middleware should be applied to all dashboard routes
 * Blocks access if subscription is suspended or doesn't exist
 */
export default defineEventHandler(async (event) => {
  // Skip for non-dashboard routes
  const path = getRequestURL(event).pathname;

  // Skip internal Nuxt routes
  if (
    path.includes("__nuxt") ||
    path.includes("_nuxt") ||
    path.startsWith("/__")
  ) {
    return;
  }

  // Always allow public/auth/onboarding endpoints
  if (
    path.startsWith("/api/auth/") ||
    path.startsWith("/api/onboarding/") ||
    path.startsWith("/auth/")
  ) {
    return;
  }

  // Allow subscription-related endpoints without an active subscription
  if (
    path === "/api/subscription" ||
    path === "/api/subscription/pay" ||
    path.startsWith("/api/subscription/paystack/")
  ) {
    return;
  }

  // Super-admin endpoints are handled separately
  if (path.startsWith("/api/admin/")) {
    return;
  }

  // Only check subscription for dashboard routes and tenant business APIs
  const isDashboardRoute = path.startsWith("/dashboard");

  // Tenant business APIs that must be subscription-protected
  const protectedApiPrefixes = [
    "/api/dashboard/",
    "/api/patients",
    "/api/medical-records",
    "/api/bills",
    "/api/payments",
    "/api/doctors",
    "/api/clinicians",
    "/api/settings",
    "/api/notifications",
    "/api/staff",
    "/api/patient-files",
  ];

  const isProtectedApi = protectedApiPrefixes.some(
    (prefix) =>
      path === prefix ||
      path.startsWith(prefix + "/") ||
      path.startsWith(prefix),
  );

  // Skip if not a dashboard route or is the subscription/billing page
  if (!isDashboardRoute && !isProtectedApi) {
    return;
  }

  // Allow access to subscription pages even without active subscription
  if (path === "/dashboard/subscription" || path === "/dashboard/billing") {
    return;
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

  // Get user profile to find tenant_id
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

  // Check subscription status
  const subscription = await getTenantSubscription(profile.tenant_id);

  // If no subscription exists or status is suspended/cancelled
  if (!subscription || subscription.status !== "active") {
    // For API calls, return 403 JSON response
    if (path.startsWith("/api/")) {
      throw createError({
        statusCode: 403,
        statusMessage: "Subscription required",
        data: {
          subscription_status: subscription?.status || "none",
          redirect_to: "/dashboard/subscription",
        },
      });
    }

    // For page requests, we'll let the frontend middleware handle the redirect
    // Just attach the subscription info so frontend knows
    event.context.subscription = subscription;
    event.context.userRole = profile.role;
    return;
  }

  // Attach subscription info to event context for use in API routes
  event.context.subscription = subscription;
  event.context.userRole = profile.role;
});
