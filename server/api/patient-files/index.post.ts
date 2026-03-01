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
};

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const supabaseUrl = config.public.supabaseUrl;
  const supabaseAnonKey = config.public.supabaseAnonKey;
  const supabaseServiceKey = config.supabaseServiceKey;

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

  // Only admin and doctor can upload files
  if (!["admin", "doctor"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only doctors and admins can upload files",
    });
  }

  // Parse multipart form data
  const formData = await readMultipartFormData(event);

  if (!formData) {
    throw createError({
      statusCode: 400,
      statusMessage: "No form data provided",
    });
  }

  let fileData: Buffer | null = null;
  let fileName = "";
  let fileType = "";
  let patientId = "";
  let medicalRecordId: string | null = null;
  let description = "";

  for (const field of formData) {
    if (field.name === "file" && field.data) {
      fileData = field.data;
      fileName = field.filename || "unnamed";
      fileType = field.type || "application/octet-stream";
    } else if (field.name === "patient_id") {
      patientId = field.data?.toString() || "";
    } else if (field.name === "medical_record_id") {
      medicalRecordId = field.data?.toString() || null;
    } else if (field.name === "description") {
      description = field.data?.toString() || "";
    }
  }

  if (!fileData || !patientId) {
    throw createError({
      statusCode: 400,
      statusMessage: "File and patient ID are required",
    });
  }

  // Generate unique storage path
  const timestamp = Date.now();
  const safeFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
  const storagePath = `${userProfile.tenant_id}/${patientId}/${timestamp}-${safeFileName}`;

  // Upload to Supabase Storage using service role key (to bypass RLS)
  const { createClient } = await import("@supabase/supabase-js");
  const adminClient = createClient(
    supabaseUrl,
    supabaseServiceKey || supabaseAnonKey,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );

  const { error: uploadError } = await adminClient.storage
    .from("patient-files")
    .upload(storagePath, fileData, {
      contentType: fileType,
      upsert: false,
    });

  if (uploadError) {
    throw createError({
      statusCode: 500,
      statusMessage: `Failed to upload file: ${uploadError.message}`,
    });
  }

  // Store metadata in database
  const { data: fileRecord, error: dbError } = await supabase
    .from("patient_files")
    .insert({
      tenant_id: userProfile.tenant_id,
      patient_id: patientId,
      medical_record_id: medicalRecordId,
      file_name: fileName,
      file_type: fileType,
      file_size: fileData.length,
      storage_path: storagePath,
      description: description?.trim() || null,
      uploaded_by: userData.user.id,
    })
    .select()
    .single();

  if (dbError) {
    // Try to clean up the uploaded file if database insert fails
    await adminClient.storage.from("patient-files").remove([storagePath]);
    throw createError({
      statusCode: 500,
      statusMessage: dbError.message,
    });
  }

  return fileRecord as PatientFile;
});
