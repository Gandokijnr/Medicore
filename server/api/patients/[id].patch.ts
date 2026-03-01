import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type UpdatePatientInput = {
  full_name?: string;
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

  const patientId = getRouterParam(event, "id");

  if (!patientId) {
    throw createError({
      statusCode: 400,
      statusMessage: "Patient ID is required",
    });
  }

  const body = await readBody<UpdatePatientInput>(event);

  const updateData: Record<string, any> = {};

  if (body.full_name !== undefined) {
    updateData.full_name = body.full_name.trim();
  }
  if (body.age !== undefined) {
    updateData.age = body.age;
  }
  if (body.gender !== undefined) {
    updateData.gender = body.gender;
  }
  if (body.phone !== undefined) {
    updateData.phone = body.phone;
  }
  if (body.address !== undefined) {
    updateData.address = body.address;
  }
  if (body.status !== undefined) {
    updateData.status = body.status;
  }

  if (Object.keys(updateData).length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "No fields to update",
    });
  }

  const { data: patient, error } = await supabase
    .from("patients")
    .update(updateData)
    .eq("id", patientId)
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
