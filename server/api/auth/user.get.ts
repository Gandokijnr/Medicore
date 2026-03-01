import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type AuthedUser = {
  id: string;
  email: string | null;
  tenant_id: string;
  full_name: string;
  role: "admin" | "doctor" | "nurse" | "accountant";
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

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("tenant_id, full_name, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !profile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  return {
    id: userData.user.id,
    email: userData.user.email ?? null,
    tenant_id: profile.tenant_id,
    full_name: profile.full_name,
    role: profile.role,
  } as AuthedUser;
});
