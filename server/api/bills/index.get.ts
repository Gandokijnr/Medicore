import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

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

export type BillWithPatient = Bill & {
  patient: {
    full_name: string;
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
  const search = (query.search as string)?.trim();
  const status = query.status as string | undefined;

  let dbQuery = supabase
    .from("bills")
    .select("*, patient:patients!inner(full_name)")
    .order("created_at", { ascending: false });

  if (search) {
    dbQuery = dbQuery.or(`patients.full_name.ilike.%${search}%`);
  }

  if (status && ["paid", "partial", "unpaid"].includes(status)) {
    dbQuery = dbQuery.eq("status", status);
  }

  const { data: bills, error } = await dbQuery;

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  return (bills || []) as BillWithPatient[];
});
