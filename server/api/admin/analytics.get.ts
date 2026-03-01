import { createServerClient } from "@supabase/ssr";
import { parseCookies, setCookie } from "h3";
import { getSupabaseAdmin } from "../../utils/supabaseAdmin";

// Super admin check - only specific emails can access
const SUPER_ADMIN_EMAILS = [
  "admin@medicore.com",
  "super@harmony.health",
  // Add more super admin emails as needed
];

export default defineEventHandler(async (event) => {
  if (event.method !== "GET") {
    throw createError({
      statusCode: 405,
      statusMessage: "Method not allowed",
    });
  }

  const config = useRuntimeConfig();
  const supabaseUrl = config.public.supabaseUrl;
  const supabaseAnonKey = config.public.supabaseAnonKey;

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

  // Verify super admin access
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  const userEmail = userData.user.email?.toLowerCase();
  
  if (!userEmail || !SUPER_ADMIN_EMAILS.includes(userEmail)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Super admin access required",
    });
  }

  const supabaseAdmin = getSupabaseAdmin();

  try {
    // Get all tenants with subscription info
    const { data: tenants, error: tenantsError } = await supabaseAdmin
      .from("tenants")
      .select(
        `
        id,
        hospital_name,
        created_at,
        subscriptions!inner (
          status,
          current_price,
          standard_price,
          discounted_price,
          discount_end_date,
          next_billing_date,
          start_date
        )
      `,
      )
      .order("created_at", { ascending: false });

    if (tenantsError) {
      throw new Error(`Failed to fetch tenants: ${tenantsError.message}`);
    }

    // Get all subscription payments
    const { data: payments, error: paymentsError } = await supabaseAdmin
      .from("subscription_payments")
      .select("amount_paid, payment_date, tenant_id")
      .order("payment_date", { ascending: false });

    if (paymentsError) {
      throw new Error(`Failed to fetch payments: ${paymentsError.message}`);
    }

    // Calculate analytics
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Active tenants count
    const activeTenants = tenants?.filter(
      (t) => t.subscriptions?.[0]?.status === "active",
    ).length || 0;

    // Suspended tenants count
    const suspendedTenants = tenants?.filter(
      (t) => t.subscriptions?.[0]?.status === "suspended",
    ).length || 0;

    // Calculate MRR (Monthly Recurring Revenue)
    const mrr =
      tenants?.reduce((sum, t) => {
        const sub = t.subscriptions?.[0];
        if (sub?.status === "active") {
          return sum + (sub.current_price || 0);
        }
        return sum;
      }, 0) || 0;

    // Calculate ARR (Annual Run Rate)
    const arr = mrr * 12;

    // Count discounted tenants (early adopters)
    const discountedTenants =
      tenants?.filter((t) => {
        const sub = t.subscriptions?.[0];
        if (!sub?.discount_end_date) return false;
        return new Date(sub.discount_end_date) > now;
      }).length || 0;

    // Revenue this month
    const revenueThisMonth =
      payments?.reduce((sum, p) => {
        const paymentDate = new Date(p.payment_date);
        if (
          paymentDate.getMonth() === currentMonth &&
          paymentDate.getFullYear() === currentYear
        ) {
          return sum + (p.amount_paid || 0);
        }
        return sum;
      }, 0) || 0;

    // Total revenue all time
    const totalRevenue =
      payments?.reduce((sum, p) => sum + (p.amount_paid || 0), 0) || 0;

    // Calculate revenue projections
    const projectedAnnualRevenue = totalRevenue + (mrr * 11); // Simplified projection

    // Get recent signups (last 30 days)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const recentSignups =
      tenants?.filter((t) => new Date(t.created_at) > thirtyDaysAgo).length ||
      0;

    // Get at-risk tenants (billing in next 7 days and not suspended)
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const atRiskTenants =
      tenants?.filter((t) => {
        const sub = t.subscriptions?.[0];
        if (!sub || sub.status !== "active") return false;
        const nextBilling = new Date(sub.next_billing_date);
        return nextBilling <= sevenDaysFromNow && nextBilling > now;
      }) || [];

    // Format tenant list for display
    const tenantList =
      tenants?.map((t) => {
        const sub = t.subscriptions?.[0];
        const tenantPayments =
          payments?.filter((p) => p.tenant_id === t.id) || [];
        const totalPaid = tenantPayments.reduce(
          (sum, p) => sum + (p.amount_paid || 0),
          0,
        );

        return {
          id: t.id,
          hospital_name: t.hospital_name,
          status: sub?.status || "unknown",
          current_price: sub?.current_price || 0,
          is_discounted:
            sub?.discount_end_date && new Date(sub.discount_end_date) > now,
          discount_ends: sub?.discount_end_date,
          next_billing_date: sub?.next_billing_date,
          total_paid: totalPaid,
          created_at: t.created_at,
        };
      }) || [];

    return {
      summary: {
        total_tenants: tenants?.length || 0,
        active_tenants: activeTenants,
        suspended_tenants: suspendedTenants,
        discounted_tenants: discountedTenants,
        recent_signups: recentSignups,
        at_risk_count: atRiskTenants.length,
      },
      revenue: {
        mrr: mrr,
        arr: arr,
        revenue_this_month: revenueThisMonth,
        total_revenue: totalRevenue,
        projected_annual: projectedAnnualRevenue,
      },
      tenants: tenantList,
      at_risk_tenants: atRiskTenants.map((t) => ({
        id: t.id,
        hospital_name: t.hospital_name,
        next_billing_date: t.subscriptions?.[0]?.next_billing_date,
      })),
    };
  } catch (error: any) {
    throw createError({
      statusCode: 500,
      statusMessage: error.message || "Failed to fetch analytics",
    });
  }
});
