import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";

type MonthPoint = {
  month: string;
  patients: number;
  revenue: number;
};

type StatusPoint = {
  name: string;
  value: number;
  color: string;
};

type DashboardMetrics = {
  totalPatients: number;
  totalPatientsChange: string;
  totalPatientsChangeType: "positive" | "negative" | "neutral";
  activeTreatments: number;
  activeTreatmentsChange: string;
  activeTreatmentsChangeType: "positive" | "negative" | "neutral";
  unpaidBills: number;
  unpaidBillsChange: string;
  unpaidBillsChangeType: "positive" | "negative" | "neutral";
  monthlyRevenue: number;
  monthlyRevenueChange: string;
  monthlyRevenueChangeType: "positive" | "negative" | "neutral";
  monthlyData: MonthPoint[];
  statusData: StatusPoint[];
};

function monthLabel(d: Date) {
  return d.toLocaleString("en-US", { month: "short" });
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

function addMonths(d: Date, months: number) {
  return new Date(d.getFullYear(), d.getMonth() + months, 1, 0, 0, 0, 0);
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function addDays(d: Date, days: number) {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + days,
    0,
    0,
    0,
    0,
  );
}

function toMonthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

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

  if (userError) {
    throw createError({ statusCode: 401, statusMessage: userError.message });
  }

  if (!userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const now = new Date();
  const windowStart = addMonths(startOfMonth(now), -6);

  const today = startOfDay(now);
  const yesterday = addDays(today, -1);

  const [
    { count: totalPatients, error: patientsCountError },
    { count: activeTreatments, error: activeTreatmentsError },
    { count: activeTreatmentsYesterday, error: activeTreatmentsYesterdayError },
    { count: newTreatmentsToday, error: newTreatmentsTodayError },
  ] = await Promise.all([
    supabase.from("patients").select("id", { count: "exact", head: true }),
    supabase
      .from("medical_records")
      .select("id", { count: "exact", head: true })
      .eq("status", "ongoing"),
    supabase
      .from("medical_records")
      .select("id", { count: "exact", head: true })
      .eq("status", "ongoing")
      .lt("created_at", yesterday.toISOString()),
    supabase
      .from("medical_records")
      .select("id", { count: "exact", head: true })
      .eq("status", "ongoing")
      .gte("created_at", today.toISOString()),
  ]);

  if (patientsCountError) {
    throw createError({
      statusCode: 500,
      statusMessage: patientsCountError.message,
    });
  }

  if (activeTreatmentsError) {
    throw createError({
      statusCode: 500,
      statusMessage: activeTreatmentsError.message,
    });
  }

  if (activeTreatmentsYesterdayError) {
    throw createError({
      statusCode: 500,
      statusMessage: activeTreatmentsYesterdayError.message,
    });
  }

  if (newTreatmentsTodayError) {
    throw createError({
      statusCode: 500,
      statusMessage: newTreatmentsTodayError.message,
    });
  }

  // Calculate treatments change from yesterday
  const treatmentsDiff =
    (activeTreatments ?? 0) - (activeTreatmentsYesterday ?? 0);
  const activeTreatmentsChange =
    treatmentsDiff === 0
      ? "No change from yesterday"
      : `${treatmentsDiff > 0 ? "+" : ""}${treatmentsDiff} from yesterday`;
  const activeTreatmentsChangeType: "positive" | "negative" | "neutral" =
    treatmentsDiff > 0
      ? "positive"
      : treatmentsDiff < 0
        ? "negative"
        : "neutral";

  const { data: billsRows, error: billsError } = await supabase
    .from("bills")
    .select("balance, status, created_at")
    .in("status", ["unpaid", "partial"]);

  const lastMonthStart = addMonths(startOfMonth(now), -1);
  const thisMonthStart = startOfMonth(now);

  const { data: lastMonthBills, error: lastMonthBillsError } = await supabase
    .from("bills")
    .select("balance, status")
    .in("status", ["unpaid", "partial"])
    .lt("created_at", thisMonthStart.toISOString())
    .gte("created_at", lastMonthStart.toISOString());

  if (billsError) {
    throw createError({ statusCode: 500, statusMessage: billsError.message });
  }

  if (lastMonthBillsError) {
    throw createError({
      statusCode: 500,
      statusMessage: lastMonthBillsError.message,
    });
  }

  const unpaidBills = (billsRows ?? []).reduce((sum, b) => {
    const bal =
      typeof b.balance === "number" ? b.balance : Number(b.balance ?? 0);
    return sum + (Number.isFinite(bal) ? bal : 0);
  }, 0);

  const lastMonthUnpaid = (lastMonthBills ?? []).reduce((sum, b) => {
    const bal =
      typeof b.balance === "number" ? b.balance : Number(b.balance ?? 0);
    return sum + (Number.isFinite(bal) ? bal : 0);
  }, 0);

  // Calculate unpaid bills change vs last month
  const unpaidDiff = unpaidBills - lastMonthUnpaid;
  const unpaidPercentChange =
    lastMonthUnpaid > 0 ? Math.round((unpaidDiff / lastMonthUnpaid) * 100) : 0;
  const unpaidBillsChange =
    lastMonthUnpaid === 0
      ? "No data for last month"
      : `${unpaidPercentChange > 0 ? "+" : ""}${unpaidPercentChange}% from last month`;
  const unpaidBillsChangeType: "positive" | "negative" | "neutral" =
    unpaidPercentChange < 0
      ? "positive"
      : unpaidPercentChange > 0
        ? "negative"
        : "neutral";

  const { data: paymentsRows, error: paymentsError } = await supabase
    .from("payments")
    .select("amount, created_at")
    .gte("created_at", windowStart.toISOString());

  if (paymentsError) {
    throw createError({
      statusCode: 500,
      statusMessage: paymentsError.message,
    });
  }

  const { data: patientsRows, error: patientsError } = await supabase
    .from("patients")
    .select("created_at, status")
    .gte("created_at", windowStart.toISOString());

  if (patientsError) {
    throw createError({
      statusCode: 500,
      statusMessage: patientsError.message,
    });
  }

  const monthBuckets = new Map<
    string,
    { month: string; patients: number; revenue: number; sort: string }
  >();

  for (let i = 0; i < 7; i++) {
    const d = addMonths(startOfMonth(now), i - 6);
    const key = toMonthKey(d);
    monthBuckets.set(key, {
      month: monthLabel(d),
      patients: 0,
      revenue: 0,
      sort: key,
    });
  }

  for (const p of patientsRows ?? []) {
    const createdAt = p.created_at ? new Date(p.created_at) : null;
    if (!createdAt) continue;
    const key = toMonthKey(startOfMonth(createdAt));
    const bucket = monthBuckets.get(key);
    if (!bucket) continue;
    bucket.patients += 1;
  }

  for (const pay of paymentsRows ?? []) {
    const createdAt = pay.created_at ? new Date(pay.created_at) : null;
    if (!createdAt) continue;
    const key = toMonthKey(startOfMonth(createdAt));
    const bucket = monthBuckets.get(key);
    if (!bucket) continue;
    const amt =
      typeof pay.amount === "number" ? pay.amount : Number(pay.amount ?? 0);
    bucket.revenue += Number.isFinite(amt) ? amt : 0;
  }

  const monthlyData: MonthPoint[] = Array.from(monthBuckets.values())
    .sort((a, b) => (a.sort < b.sort ? -1 : 1))
    .map(({ month, patients, revenue }) => ({
      month,
      patients,
      revenue: Math.round(revenue * 100) / 100,
    }));

  const lastMonthRevenue = monthlyData.at(-2)?.revenue ?? 0;
  const currentRevenue = monthlyData.at(-1)?.revenue ?? 0;
  const revenueDiff = currentRevenue - lastMonthRevenue;
  const revenuePercentChange =
    lastMonthRevenue > 0
      ? Math.round((revenueDiff / lastMonthRevenue) * 100)
      : 0;
  const monthlyRevenueChange =
    lastMonthRevenue === 0
      ? "No data for last month"
      : `${revenuePercentChange > 0 ? "+" : ""}${revenuePercentChange}% from last month`;
  const monthlyRevenueChangeType: "positive" | "negative" | "neutral" =
    revenuePercentChange > 0
      ? "positive"
      : revenuePercentChange < 0
        ? "negative"
        : "neutral";

  // Calculate total patients change vs last month
  const lastMonthPatients = monthlyData.at(-2)?.patients ?? 0;
  const currentMonthPatients = monthlyData.at(-1)?.patients ?? 0;
  const patientsDiff = currentMonthPatients - lastMonthPatients;
  const patientsPercentChange =
    lastMonthPatients > 0
      ? Math.round((patientsDiff / lastMonthPatients) * 100)
      : 0;
  const totalPatientsChange =
    lastMonthPatients === 0
      ? "No data for last month"
      : `${patientsPercentChange > 0 ? "+" : ""}${patientsPercentChange}% from last month`;
  const totalPatientsChangeType: "positive" | "negative" | "neutral" =
    patientsPercentChange > 0
      ? "positive"
      : patientsPercentChange < 0
        ? "negative"
        : "neutral";

  const statusCounts = (patientsRows ?? []).reduce(
    (acc, row) => {
      const s = row.status as string | null | undefined;
      if (!s) return acc;
      acc[s] = (acc[s] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const statusKeys = ["recovered", "discharged", "admitted"] as const;
  type StatusKey = (typeof statusKeys)[number];

  const statusColors: Record<StatusKey, string> = {
    recovered: "hsl(152, 60%, 42%)",
    discharged: "hsl(38, 92%, 50%)",
    admitted: "hsl(205, 85%, 55%)",
  };

  const statusNames: Record<StatusKey, string> = {
    recovered: "Recovered",
    discharged: "Discharged",
    admitted: "Admitted",
  };

  const statusData: StatusPoint[] = statusKeys.map((key) => ({
    name: statusNames[key],
    value: statusCounts[key] ?? 0,
    color: statusColors[key],
  }));

  const result: DashboardMetrics = {
    totalPatients: totalPatients ?? 0,
    totalPatientsChange,
    totalPatientsChangeType,
    activeTreatments: activeTreatments ?? 0,
    activeTreatmentsChange,
    activeTreatmentsChangeType,
    unpaidBills: Math.round(unpaidBills * 100) / 100,
    unpaidBillsChange,
    unpaidBillsChangeType,
    monthlyRevenue: Math.round(currentRevenue * 100) / 100,
    monthlyRevenueChange,
    monthlyRevenueChangeType,
    monthlyData,
    statusData,
  };

  return result;
});
