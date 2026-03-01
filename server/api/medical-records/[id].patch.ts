import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type UpdateMedicalRecordInput = {
  sickness?: string | null;
  diagnosis?: string | null;
  treatment_plan?: string | null;
  status?: "ongoing" | "recovered";
  doctor_id?: string | null;
  doctor_ids?: string[] | null;
  nurse_ids?: string[] | null;
};

export type MedicalRecord = {
  id: string;
  tenant_id: string;
  patient_id: string;
  sickness: string | null;
  diagnosis: string | null;
  treatment_plan: string | null;
  doctor_id: string | null;
  doctor_ids?: string[];
  nurse_ids?: string[];
  status: "ongoing" | "recovered";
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

  // Get current user's role
  const { data: userProfile, error: profileError } = await supabase
    .from("users")
    .select("role")
    .eq("id", userData.user.id)
    .single();

  if (profileError) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  // Only admin and doctor can update medical records
  if (!["admin", "doctor"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only doctors and admins can update medical records",
    });
  }

  const recordId = getRouterParam(event, "id");

  if (!recordId) {
    throw createError({
      statusCode: 400,
      statusMessage: "Record ID is required",
    });
  }

  const body = await readBody<UpdateMedicalRecordInput>(event);

  const updateData: Record<string, any> = {};

  if (body.sickness !== undefined) {
    updateData.sickness = body.sickness?.trim() ?? null;
  }
  if (body.diagnosis !== undefined) {
    updateData.diagnosis = body.diagnosis?.trim() ?? null;
  }
  if (body.treatment_plan !== undefined) {
    updateData.treatment_plan = body.treatment_plan?.trim() ?? null;
  }
  if (body.status !== undefined) {
    updateData.status = body.status;
  }

  // Assignment rules:
  // - Admin can update doctor and nurse assignments
  // - Doctor can update nurse assignments only
  if (["admin", "doctor"].includes(userProfile.role)) {
    if (body.doctor_ids !== undefined) {
      const ids = (body.doctor_ids || [])
        .filter((x): x is string => typeof x === "string" && !!x)
        .filter((x, idx, arr) => arr.indexOf(x) === idx);
      updateData.doctor_ids = ids;
      updateData.doctor_id = ids[0] ?? null;
    } else if (body.doctor_id !== undefined) {
      updateData.doctor_id = body.doctor_id;
      updateData.doctor_ids = body.doctor_id ? [body.doctor_id] : [];
    }
  }

  if (
    body.nurse_ids !== undefined &&
    ["admin", "doctor"].includes(userProfile.role)
  ) {
    const ids = (body.nurse_ids || [])
      .filter((x): x is string => typeof x === "string" && !!x)
      .filter((x, idx, arr) => arr.indexOf(x) === idx);
    updateData.nurse_ids = ids;
  }

  if (Object.keys(updateData).length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "No fields to update",
    });
  }

  const { data: record, error } = await supabase
    .from("medical_records")
    .update(updateData)
    .eq("id", recordId)
    .select()
    .single();

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return record as MedicalRecord;
});
