import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type CreateMedicalRecordInput = {
  patient_id: string;
  doctor_id?: string | null;
  doctor_ids?: string[] | null;
  nurse_ids?: string[] | null;
  sickness?: string | null;
  diagnosis?: string | null;
  treatment_plan?: string | null;
  status?: "ongoing" | "recovered";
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

  // Get current user's tenant_id and role
  const { data: userProfile, error: profileError } = await supabase
    .from("users")
    .select("tenant_id, role")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !userProfile?.tenant_id) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to retrieve user profile",
    });
  }

  // Only admin and doctor can create medical records
  if (!["admin", "doctor"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only doctors and admins can create medical records",
    });
  }

  const body = await readBody<CreateMedicalRecordInput>(event);

  if (!body?.patient_id) {
    throw createError({
      statusCode: 400,
      statusMessage: "Patient ID is required",
    });
  }

  const doctorIdsFromBody = (body.doctor_ids || [])
    .filter((x): x is string => typeof x === "string" && !!x)
    .filter((x, idx, arr) => arr.indexOf(x) === idx);

  const nurseIdsFromBody = (body.nurse_ids || [])
    .filter((x): x is string => typeof x === "string" && !!x)
    .filter((x, idx, arr) => arr.indexOf(x) === idx);

  // Compatibility: keep single doctor_id populated
  // Admin and doctor can assign doctors; if none provided, default to current user
  let assignedDoctorId: string;
  if (userProfile.role === "admin" || userProfile.role === "doctor") {
    assignedDoctorId =
      body.doctor_id || doctorIdsFromBody[0] || userData.user.id;
  } else {
    assignedDoctorId = userData.user.id;
  }

  const finalDoctorIds =
    userProfile.role === "admin" || userProfile.role === "doctor"
      ? doctorIdsFromBody.length > 0
        ? doctorIdsFromBody
        : assignedDoctorId
          ? [assignedDoctorId]
          : []
      : [userData.user.id];

  const { data: record, error } = await supabase
    .from("medical_records")
    .insert({
      tenant_id: userProfile.tenant_id,
      patient_id: body.patient_id,
      sickness: body.sickness?.trim() ?? null,
      diagnosis: body.diagnosis?.trim() ?? null,
      treatment_plan: body.treatment_plan?.trim() ?? null,
      doctor_id: assignedDoctorId,
      doctor_ids: finalDoctorIds,
      nurse_ids: nurseIdsFromBody,
      status: body.status ?? "ongoing",
    })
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
