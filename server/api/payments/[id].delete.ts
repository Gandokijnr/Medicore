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

  // Only admin and accountant can delete payments
  if (!["admin", "accountant"].includes(userProfile.role)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Only admins and accountants can delete payments",
    });
  }

  const paymentId = getRouterParam(event, "id");

  if (!paymentId) {
    throw createError({
      statusCode: 400,
      statusMessage: "Payment ID is required",
    });
  }

  // Get payment info to update bill after deletion
  const { data: payment } = await supabase
    .from("payments")
    .select("bill_id, amount")
    .eq("id", paymentId)
    .single();

  if (!payment) {
    throw createError({
      statusCode: 404,
      statusMessage: "Payment not found",
    });
  }

  // Delete payment
  const { error } = await supabase
    .from("payments")
    .delete()
    .eq("id", paymentId);

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  // Recalculate bill amount_paid and status
  const { data: bill } = await supabase
    .from("bills")
    .select("total_amount, amount_paid")
    .eq("id", payment.bill_id)
    .single();

  if (bill) {
    const newAmountPaid = Math.max(0, bill.amount_paid - payment.amount);
    const newBalance = bill.total_amount - newAmountPaid;
    const newStatus =
      newBalance <= 0 ? "paid" : newAmountPaid > 0 ? "partial" : "unpaid";

    await supabase
      .from("bills")
      .update({
        amount_paid: newAmountPaid,
        status: newStatus,
      })
      .eq("id", payment.bill_id);
  }

  return { success: true, id: paymentId };
});
