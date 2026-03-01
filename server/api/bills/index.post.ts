import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type CreateBillInput = {
  patient_id: string;
  total_amount: number;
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

  // Only admin and accountant can create bills
  if (!["admin", "accountant"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admins and accountants can create bills",
    });
  }

  const body = await readBody<CreateBillInput>(event);

  if (!body?.patient_id || body?.total_amount === undefined || body?.total_amount < 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Patient ID and valid total amount are required",
    });
  }

  const { data: bill, error } = await supabase
    .from("bills")
    .insert({
      tenant_id: userProfile.tenant_id,
      patient_id: body.patient_id,
      total_amount: body.total_amount,
      amount_paid: 0,
      status: "unpaid",
    })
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
