import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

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

  // Only admin can delete files
  if (userProfile.role !== "admin") {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admins can delete files",
    });
  }

  const fileId = getRouterParam(event, "id");

  if (!fileId) {
    throw createError({
      statusCode: 400,
      statusMessage: "File ID is required",
    });
  }

  // Get file info first to delete from storage
  const { data: fileInfo } = await supabase
    .from("patient_files")
    .select("storage_path")
    .eq("id", fileId)
    .single();

  // Delete from database
  const { error } = await supabase
    .from("patient_files")
    .delete()
    .eq("id", fileId);

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  // Try to delete from storage (ignore errors if file doesn't exist)
  if (fileInfo?.storage_path) {
    await supabase.storage.from("patient-files").remove([fileInfo.storage_path]);
  }

  return { success: true, id: fileId };
});
