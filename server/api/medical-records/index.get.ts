import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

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

export type MedicalRecordWithPatient = MedicalRecord & {
  patient: {
    full_name: string;
  } | null;
  doctor: {
    full_name: string;
  } | null;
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

  const query = getQuery(event);
  const search = (query.search as string)?.trim();

  let dbQuery = supabase
    .from("medical_records")
    .select(
      "id, tenant_id, patient_id, sickness, diagnosis, treatment_plan, doctor_id, doctor_ids, nurse_ids, status, created_at, patient:patients!inner(full_name), doctor:users(full_name)",
    )
    .order("created_at", { ascending: false });

  if (search) {
    dbQuery = dbQuery.or(
      `sickness.ilike.%${search}%,diagnosis.ilike.%${search}%,patients.full_name.ilike.%${search}%`,
    );
  }

  const { data: records, error } = await dbQuery;

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return (records || []) as MedicalRecordWithPatient[];
});
