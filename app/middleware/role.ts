type UserRole = "admin" | "doctor" | "nurse" | "accountant";

export default defineNuxtRouteMiddleware(async (to) => {
  const { $supabase } = useNuxtApp();
  const { useAuthStore } = await import("~/stores/auth");
  const auth = useAuthStore();
  await auth.init($supabase);

  const required =
    (to.meta?.role as UserRole | UserRole[] | undefined) ?? undefined;
  if (!required) return;

  if (!auth.isAuthenticated) {
    return navigateTo("/auth/login");
  }

  const roles = Array.isArray(required) ? required : [required];
  if (!auth.role || !roles.includes(auth.role)) {
    return navigateTo("/dashboard");
  }
});
