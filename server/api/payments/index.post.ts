import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import { createClient } from "@supabase/supabase-js";

export type CreatePaymentInput = {
  bill_id: string;
  amount: number;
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

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError || !sessionData?.session?.access_token) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const authedClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      headers: {
        Authorization: `Bearer ${sessionData.session.access_token}`,
      },
    },
  });

  const { data: tenantIdFromDb, error: tenantIdError } = await authedClient.rpc(
    "current_user_tenant_id",
  );
  const { data: roleFromDb, error: roleError } =
    await authedClient.rpc("current_user_role");

  if (tenantIdError || roleError) {
    throw createError({
      statusCode: 500,
      statusMessage: "Failed to resolve user tenant/role",
    });
  }

  if (!tenantIdFromDb || !roleFromDb) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "User profile is missing tenant/role. Ensure you have a row in public.users for this auth user.",
    });
  }

  // Only admin, accountant, and doctor can record payments
  if (!["admin", "accountant", "doctor"].includes(roleFromDb)) {
    throw createError({
      statusCode: 403,
      statusMessage:
        "Only admins, accountants, and doctors can record payments",
    });
  }

  const body = await readBody<CreatePaymentInput>(event);

  if (!body?.bill_id || body?.amount === undefined || body?.amount <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Bill ID and valid amount are required",
    });
  }

  // Get bill info to validate
  const { data: bill, error: billError } = await authedClient
    .from("bills")
    .select("total_amount, amount_paid, balance, tenant_id")
    .eq("id", body.bill_id)
    .single();

  if (billError) {
    throw createError({
      statusCode: 500,
      statusMessage: billError.message,
    });
  }

  if (!bill) {
    throw createError({
      statusCode: 404,
      statusMessage: "Bill not found",
    });
  }

  if (bill.tenant_id !== tenantIdFromDb) {
    throw createError({
      statusCode: 403,
      statusMessage: "Cannot record payment for bill in different tenant",
    });
  }

  if (body.amount > bill.balance) {
    throw createError({
      statusCode: 400,
      statusMessage: `Payment amount cannot exceed remaining balance of ${bill.balance}`,
    });
  }

  // Create payment
  const { data: payment, error } = await authedClient
    .from("payments")
    .insert({
      tenant_id: tenantIdFromDb,
      bill_id: body.bill_id,
      amount: body.amount,
      payment_method: body.payment_method?.trim() || null,
    })
    .select()
    .single();

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  // Update bill
  const newAmountPaid = bill.amount_paid + body.amount;
  const newBalance = bill.total_amount - newAmountPaid;
  const newStatus =
    newBalance <= 0 ? "paid" : newAmountPaid > 0 ? "partial" : "unpaid";

  const { error: updateError } = await authedClient
    .from("bills")
    .update({
      amount_paid: newAmountPaid,
      status: newStatus,
    })
    .eq("id", body.bill_id);

  if (updateError) {
    console.error("Failed to update bill after payment:", updateError);
  }

  return payment as Payment;
});
