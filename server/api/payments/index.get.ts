import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type Payment = {
  id: string;
  tenant_id: string;
  bill_id: string;
  amount: number;
  payment_method: string | null;
  created_at: string;
};

export type PaymentWithBill = Payment & {
  bill: {
    patient: { full_name: string } | null;
  } | null;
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
  const billId = query.bill_id as string | undefined;

  let dbQuery = supabase
    .from("payments")
    .select("*, bill:bills!inner(patient:patients(full_name))")
    .order("created_at", { ascending: false });

  if (billId) {
    dbQuery = dbQuery.eq("bill_id", billId);
  }

  const { data: payments, error } = await dbQuery;

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return (payments || []) as PaymentWithBill[];
});
