<script setup lang="ts">
import {
  Building2,
  TrendingUp,
  DollarSign,
  Users,
  AlertTriangle,
  Tag,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";

definePageMeta({ layout: "dashboard" });

type TenantStatus = "active" | "suspended" | "unknown";

type TenantInfo = {
  id: string;
  hospital_name: string;
  status: TenantStatus;
  current_price: number;
  is_discounted: boolean;
  discount_ends: string | null;
  next_billing_date: string;
  total_paid: number;
  created_at: string;
};

type AnalyticsData = {
  summary: {
    total_tenants: number;
    active_tenants: number;
    suspended_tenants: number;
    discounted_tenants: number;
    recent_signups: number;
    at_risk_count: number;
  };
  revenue: {
    mrr: number;
    arr: number;
    revenue_this_month: number;
    total_revenue: number;
    projected_annual: number;
  };
  tenants: TenantInfo[];
  at_risk_tenants: Array<{
    id: string;
    hospital_name: string;
    next_billing_date: string;
  }>;
};

const { data, pending, error, refresh } = useLazyFetch<AnalyticsData>(
  "/api/admin/analytics",
);

const tenants = computed(() => data.value?.tenants || []);
const atRiskTenants = computed(() => data.value?.at_risk_tenants || []);

const formatMoney = (amount: number) => {
  return `₦${amount.toLocaleString("en-NG")}`;
};

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatCompactNumber = (num: number) => {
  if (num >= 1000000) return `₦${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `₦${(num / 1000).toFixed(1)}K`;
  return `₦${num}`;
};
</script>

<template>
  <div>
    <PageHeader
      title="Super Admin Dashboard"
      description="Platform-wide analytics and subscription management"
    >
      <template #actions>
        <Button variant="outline" @click="refresh()"> Refresh Data </Button>
      </template>
    </PageHeader>

    <!-- Loading -->
    <div v-if="pending" class="py-12 text-center">
      <div
        class="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
      />
      <p class="text-muted-foreground">Loading analytics...</p>
    </div>

    <!-- Error -->
    <div
      v-else-if="error"
      class="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive"
    >
      {{ error.message }}
      <Button variant="outline" size="sm" class="ml-2" @click="refresh()">
        Retry
      </Button>
    </div>

    <!-- Dashboard Content -->
    <div v-else-if="data" class="space-y-6">
      <!-- Summary Cards -->
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <!-- Total Tenants -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10"
            >
              <Building2 class="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">Total Hospitals</p>
              <p class="text-2xl font-bold">{{ data.summary.total_tenants }}</p>
            </div>
          </div>
          <div class="mt-3 flex items-center gap-1 text-xs">
            <span class="text-green-600 flex items-center gap-0.5">
              <ArrowUpRight class="h-3 w-3" />
              {{ data.summary.recent_signups }}
            </span>
            <span class="text-muted-foreground">new this month</span>
          </div>
        </div>

        <!-- Active Tenants -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10"
            >
              <Users class="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">Active Subscriptions</p>
              <p class="text-2xl font-bold">
                {{ data.summary.active_tenants }}
              </p>
            </div>
          </div>
          <div class="mt-3 text-xs text-muted-foreground">
            {{ data.summary.suspended_tenants }} suspended
          </div>
        </div>

        <!-- MRR -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"
            >
              <TrendingUp class="h-5 w-5 text-primary" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">
                Monthly Recurring Revenue
              </p>
              <p class="text-2xl font-bold">
                {{ formatCompactNumber(data.revenue.mrr) }}
              </p>
            </div>
          </div>
          <div class="mt-3 text-xs text-muted-foreground">
            {{ formatCompactNumber(data.revenue.arr) }} ARR
          </div>
        </div>

        <!-- Revenue This Month -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10"
            >
              <DollarSign class="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">Revenue This Month</p>
              <p class="text-2xl font-bold">
                {{ formatCompactNumber(data.revenue.revenue_this_month) }}
              </p>
            </div>
          </div>
          <div class="mt-3 text-xs text-muted-foreground">
            Total: {{ formatCompactNumber(data.revenue.total_revenue) }}
          </div>
        </div>
      </div>

      <!-- Second Row Stats -->
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <!-- Discounted Tenants -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10"
            >
              <Tag class="h-5 w-5 text-purple-500" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">Early Adopters</p>
              <p class="text-2xl font-bold">
                {{ data.summary.discounted_tenants }}
              </p>
            </div>
          </div>
          <p class="mt-3 text-xs text-muted-foreground">
            On discounted pricing plan
          </p>
        </div>

        <!-- At Risk -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500/10"
            >
              <AlertTriangle class="h-5 w-5 text-orange-500" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">Billing Due Soon</p>
              <p class="text-2xl font-bold">{{ data.summary.at_risk_count }}</p>
            </div>
          </div>
          <p class="mt-3 text-xs text-muted-foreground">Next 7 days</p>
        </div>

        <!-- Projected Revenue -->
        <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/10"
            >
              <TrendingUp class="h-5 w-5 text-indigo-500" />
            </div>
            <div>
              <p class="text-sm text-muted-foreground">Projected Annual</p>
              <p class="text-2xl font-bold">
                {{ formatCompactNumber(data.revenue.projected_annual) }}
              </p>
            </div>
          </div>
          <p class="mt-3 text-xs text-muted-foreground">Based on current MRR</p>
        </div>
      </div>

      <!-- At Risk Tenants Alert -->
      <div
        v-if="data.at_risk_tenants.length > 0"
        class="rounded-lg border border-orange-200 bg-orange-50 p-4 dark:border-orange-900 dark:bg-orange-950/30"
      >
        <h3
          class="mb-3 flex items-center gap-2 font-semibold text-orange-800 dark:text-orange-300"
        >
          <Clock class="h-4 w-4" />
          Billing Due in Next 7 Days ({{ data.at_risk_tenants.length }})
        </h3>
        <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <div
            v-for="riskTenant in atRiskTenants"
            :key="riskTenant.id"
            class="rounded-md bg-white p-3 shadow-sm dark:bg-black/20"
          >
            <p class="font-medium">{{ riskTenant.hospital_name }}</p>
            <p class="text-xs text-muted-foreground">
              Due: {{ formatDate(riskTenant.next_billing_date) }}
            </p>
          </div>
        </div>
      </div>

      <!-- All Tenants Table -->
      <div class="rounded-xl border border-border bg-card shadow-sm">
        <div class="border-b border-border px-5 py-4">
          <h3 class="font-semibold">All Hospital Tenants</h3>
          <p class="text-sm text-muted-foreground">
            Complete list of registered hospitals and their subscription status
          </p>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr class="border-b border-border bg-muted/50">
                <th
                  class="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground"
                >
                  Hospital
                </th>
                <th
                  class="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground"
                >
                  Status
                </th>
                <th
                  class="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground"
                >
                  Current Price
                </th>
                <th
                  class="px-4 py-3 text-left text-xs font-semibold uppercase text-muted-foreground"
                >
                  Next Billing
                </th>
                <th
                  class="px-4 py-3 text-right text-xs font-semibold uppercase text-muted-foreground"
                >
                  Total Paid
                </th>
                <th
                  class="px-4 py-3 text-right text-xs font-semibold uppercase text-muted-foreground"
                >
                  Joined
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              <tr
                v-for="tenant in tenants"
                :key="tenant.id"
                class="transition-colors hover:bg-muted/30"
              >
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div
                      class="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 font-bold text-primary text-xs"
                    >
                      {{ tenant.hospital_name.charAt(0).toUpperCase() }}
                    </div>
                    <span class="font-medium">{{ tenant.hospital_name }}</span>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <span
                    :class="{
                      'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400':
                        tenant.status === 'active',
                      'bg-destructive/10 text-destructive':
                        tenant.status === 'suspended',
                    }"
                    class="inline-flex items-center rounded-full px-2 py-1 text-xs font-medium"
                  >
                    {{ tenant.status }}
                  </span>
                  <span
                    v-if="tenant.is_discounted"
                    class="ml-2 inline-flex items-center rounded-full bg-purple-100 px-2 py-1 text-xs font-medium text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                  >
                    Discount
                  </span>
                </td>
                <td class="px-4 py-3 font-medium">
                  {{ formatMoney(tenant.current_price) }}
                </td>
                <td class="px-4 py-3 text-sm text-muted-foreground">
                  {{ formatDate(tenant.next_billing_date) }}
                </td>
                <td class="px-4 py-3 text-right font-medium text-green-600">
                  {{ formatMoney(tenant.total_paid) }}
                </td>
                <td class="px-4 py-3 text-right text-sm text-muted-foreground">
                  {{ formatDate(tenant.created_at) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
