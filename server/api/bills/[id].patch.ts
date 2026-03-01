import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type UpdateBillInput = {
  total_amount?: number;
};

export type Bill = {
  id: string;
  tenant_id: string;
  patient_id: string;
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: "paid" | "partial" | "unpaid";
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

  // Only admin and accountant can update bills
  if (!["admin", "accountant"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admins and accountants can update bills",
    });
  }

  const billId = getRouterParam(event, "id");

  if (!billId) {
    throw createError({
      statusCode: 400,
      statusMessage: "Bill ID is required",
    });
  }

  const body = await readBody<UpdateBillInput>(event);

  const updateData: Record<string, any> = {};

  if (body.total_amount !== undefined && body.total_amount >= 0) {
    updateData.total_amount = body.total_amount;
  }

  if (Object.keys(updateData).length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "No fields to update",
    });
  }

  const { data: bill, error } = await supabase
    .from("bills")
    .update(updateData)
    .eq("id", billId)
    .select()
    .single();

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return bill as Bill;
});
