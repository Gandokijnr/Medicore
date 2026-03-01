import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type PatientFile = {
  id: string;
  tenant_id: string;
  patient_id: string;
  medical_record_id: string | null;
  file_name: string;
  file_type: string | null;
  file_size: number | null;
  storage_path: string;
  description: string | null;
  created_at: string;
  uploaded_by: string | null;
  uploader?: { full_name: string } | null;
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
  const patientId = query.patient_id as string | undefined;
  const recordId = query.record_id as string | undefined;

  let dbQuery = supabase
    .from("patient_files")
    .select("*, uploader:users(full_name)")
    .order("created_at", { ascending: false });

  if (patientId) {
    dbQuery = dbQuery.eq("patient_id", patientId);
  }

  if (recordId) {
    dbQuery = dbQuery.eq("medical_record_id", recordId);
  }

  const { data: files, error } = await dbQuery;

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return (files || []) as PatientFile[];
});
