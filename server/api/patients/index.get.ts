import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

export type Patient = {
  id: string;
  tenant_id: string;
  full_name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  status: "admitted" | "discharged" | "recovered";
  created_at: string;
};

export type PatientWithDoctor = Patient & {
  doctor_name?: string | null;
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
    .from("patients")
    .select("*, medical_records!left(doctor_id, users!left(full_name))")
    .order("created_at", { ascending: false });

  if (search) {
    dbQuery = dbQuery.ilike("full_name", `%${search}%`);
  }

  if (status && ["admitted", "discharged", "recovered"].includes(status)) {
    dbQuery = dbQuery.eq("status", status);
  }

  const { data: patients, error } = await dbQuery;

  if (error) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message,
    });
  }

  const formattedPatients: PatientWithDoctor[] = (patients || []).map((p: any) => ({
    id: p.id,
    tenant_id: p.tenant_id,
    full_name: p.full_name,
    age: p.age,
    gender: p.gender,
    phone: p.phone,
    address: p.address,
    status: p.status,
    created_at: p.created_at,
    doctor_name: p.medical_records?.[0]?.users?.full_name || null,
  }));

  return formattedPatients;
});
