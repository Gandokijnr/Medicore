import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type CreatePatientInput = {
  full_name: string;
  age?: number | null;
  gender?: string | null;
  phone?: string | null;
  address?: string | null;
  status?: "admitted" | "discharged" | "recovered";
};

export type Patient = {
  id: string;
  tenant_id: string;
  full_name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  status: "admitted" | "discharged" | "recovered";
  created_at: string;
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
      statusMessage: "Failed to retrieve user tenant",
    });
  }

  const body = await readBody<CreatePatientInput>(event);

  if (!body?.full_name?.trim()) {
    throw createError({
      statusCode: 400,
      statusMessage: "Patient name is required",
    });
  }

  const { data: patient, error } = await supabase
    .from("patients")
    .insert({
      tenant_id: userProfile.tenant_id,
      full_name: body.full_name.trim(),
      age: body.age ?? null,
      gender: body.gender ?? null,
      phone: body.phone ?? null,
      address: body.address ?? null,
      status: body.status ?? "admitted",
    })
    .select()
    .single();

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return patient as Patient;
});
