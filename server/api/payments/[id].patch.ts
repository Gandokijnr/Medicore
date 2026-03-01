import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type UpdatePaymentInput = {
  payment_method?: string;
};

export type Payment = {
  id: string;
  tenant_id: string;
  bill_id: string;
  amount: number;
  payment_method: string | null;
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

  // Only admin and accountant can update payments
  if (!["admin", "accountant"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admins and accountants can update payments",
    });
  }

  const paymentId = getRouterParam(event, "id");

  if (!paymentId) {
    throw createError({
      statusCode: 400,
      statusMessage: "Payment ID is required",
    });
  }

  const body = await readBody<UpdatePaymentInput>(event);

  const updateData: Record<string, any> = {};

  if (body.payment_method !== undefined) {
    updateData.payment_method = body.payment_method?.trim() || null;
  }

  if (Object.keys(updateData).length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "No fields to update",
    });
  }

  const { data: payment, error } = await supabase
    .from("payments")
    .update(updateData)
    .eq("id", paymentId)
    .select()
    .single();

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return payment as Payment;
});
