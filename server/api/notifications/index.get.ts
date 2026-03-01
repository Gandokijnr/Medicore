import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type NotificationType =
  | "new_patient"
  | "new_medical_record"
  | "bill_created"
  | "payment_received"
  | "patient_discharged"
  | "system";

export type Notification = {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link: string | null;
  metadata: Record<string, unknown> | null;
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

  // Get current user
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const query = getQuery(event);
  const limit = Math.min(parseInt(query.limit as string) || 20, 50);
  const unreadOnly = query.unreadOnly === "true";

  let dbQuery = supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userData.user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (unreadOnly) {
    dbQuery = dbQuery.eq("read", false);
  }

  const { data: notifications, error } = await dbQuery;

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to fetch notifications",
    });
  }

  // Get unread count
  const { count: unreadCount, error: countError } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userData.user.id)
    .eq("read", false);

  return {
    notifications: (notifications || []) as Notification[],
    unreadCount: unreadCount || 0,
  };
});
