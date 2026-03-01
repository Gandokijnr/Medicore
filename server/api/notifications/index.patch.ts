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

  // Get current user
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const body = await readBody(event);
  const { notificationId, markAllRead } = body;

  if (markAllRead) {
    // Mark all notifications as read
    const { error } = await supabase
      .from("notifications")
      .update({ read: true })
      .eq("user_id", userData.user.id)
      .eq("read", false);

    if (error) {
      throw createError({
        statusCode: 500,
        statusMessage: "Failed to mark notifications as read",
      });
    }

    return { success: true, markedAllRead: true };
  }

  if (!notificationId) {
    throw createError({
      statusCode: 400,
      statusMessage: "notificationId is required",
    });
  }

  // Mark specific notification as read
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId)
    .eq("user_id", userData.user.id);

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to mark notification as read",
    });
  }

  return { success: true, notificationId };
});
