import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type TenantSettings = {
  id: string;
  hospital_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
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

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id, hospital_name, email, phone, address")
    .eq("id", userProfile.tenant_id)
    .single();

  if (tenantError) {
    throw createError({
      statusCode: 500,
      statusMessage: tenantError.message,
    });
  }

  return tenant as TenantSettings;
});
