import { useAuthStore } from "~/stores/auth";

export default defineNuxtRouteMiddleware(async (to) => {
  const { $supabase } = useNuxtApp();
  const auth = useAuthStore();

  // Only init auth if not already initialized (check if user exists)
  if (!auth.userId) {
    await auth.init($supabase);
  }

  const isAuthRoute = to.path.startsWith("/auth");
  const isSubscriptionRoute =
    to.path.startsWith("/dashboard/subscription") ||
    to.path.startsWith("/dashboard/billing");
  const isAdminRoute = to.path.startsWith("/admin");
  const isPublic = isAuthRoute;

  if (!auth.isAuthenticated && !isPublic) {
    return navigateTo("/auth/login");
  }

  if (auth.isAuthenticated && isAuthRoute) {
    return navigateTo("/dashboard");
  }

  // Enforce subscription access for all protected app pages.
  // Most modules live outside /dashboard (e.g. /patients, /billing), so we check any non-public route.
  if (
    auth.isAuthenticated &&
    !isPublic &&
    !isSubscriptionRoute &&
    !isAdminRoute
  ) {
    try {
      const response = await $fetch<{
        subscription: { status: string } | null;
        billing?: {
          days_until_billing?: number;
          outstanding_amount?: number;
          next_billing_date?: string;
        } | null;
      }>("/api/subscription");

      const status = response.subscription?.status;
      const outstandingAmount = response.billing?.outstanding_amount ?? 0;
      const daysUntilBilling = response.billing?.days_until_billing;

      // Treat subscription as expired if:
      // - no subscription
      // - not active (suspended/cancelled)
      // - outstanding balance exists (overdue)
      // - billing says 0 days remaining (due today/overdue)
      const isExpired =
        !status ||
        status !== "active" ||
        outstandingAmount > 0 ||
        daysUntilBilling === 0;

      if (isExpired) {
        return navigateTo("/dashboard/subscription");
      }
    } catch {
      // If API fails, allow access but subscription page will handle it
    }
  }
});
