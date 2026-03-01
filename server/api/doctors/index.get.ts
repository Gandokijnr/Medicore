import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type Doctor = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  phone: string | null;
};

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

  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  // Get current user's tenant_id
  const { data: userProfile, error: profileError } = await supabase
    .from("users")
    .select("tenant_id")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !userProfile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  // Fetch doctors (users with role 'doctor' or 'admin') in the same tenant
  const { data: doctors, error } = await supabase
    .from("users")
    .select("id, full_name, email, role, phone")
    .eq("tenant_id", userProfile.tenant_id)
    .in("role", ["doctor", "admin"])
    .order("full_name");

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return (doctors || []) as Doctor[];
});
