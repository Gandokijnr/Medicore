import { createClient } from "@supabase/supabase-js";
import { useRuntimeConfig } from "#imports";

export function getSupabaseAdmin() {
  const config = useRuntimeConfig();

  const url = config.supabaseUrl;
  const serviceRoleKey = config.supabaseServiceRoleKey;

  if (!url) {
    throw new Error("Missing runtimeConfig.supabaseUrl");
  }

  if (!serviceRoleKey) {
    throw new Error("Missing runtimeConfig.supabaseServiceRoleKey");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
