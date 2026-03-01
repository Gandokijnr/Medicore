<script setup lang="ts">
import { Users, Activity, CreditCard, TrendingUp } from "lucide-vue-next";
import RevenueOverviewChart from "~/components/charts/RevenueOverviewChart.vue";
import PatientStatusChart from "~/components/charts/PatientStatusChart.vue";
import { useAuthStore } from "~/stores/auth";

definePageMeta({ layout: "dashboard" });

type MonthPoint = { month: string; patients: number; revenue: number };
type StatusPoint = { name: string; value: number; color: string };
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

const auth = useAuthStore();

const hydrated = ref(false);
onMounted(() => {
  hydrated.value = true;
});

const welcomeDescription = computed(() => {
  if (!hydrated.value) return "Welcome back";
  const name = auth.profile?.full_name ?? auth.userEmail ?? "";
  const hospital = auth.tenant?.hospital_name ?? "";
  if (name && hospital) return `Welcome back, ${name} (${hospital})`;
  if (name) return `Welcome back, ${name}`;
  if (hospital) return `Welcome back (${hospital})`;
  return "Welcome back";
});

const { data, pending, error } = useLazyFetch<DashboardMetrics>(
  "/api/dashboard/metrics",
);

const metrics = computed(() =>
  data.value
    ? data.value
    : {
        totalPatients: 0,
        totalPatientsChange: "No data",
        totalPatientsChangeType: "neutral" as const,
        activeTreatments: 0,
        activeTreatmentsChange: "No data",
        activeTreatmentsChangeType: "neutral" as const,
        unpaidBills: 0,
        unpaidBillsChange: "No data",
        unpaidBillsChangeType: "neutral" as const,
        monthlyRevenue: 0,
        monthlyRevenueChange: "No data",
        monthlyRevenueChangeType: "neutral" as const,
        monthlyData: [] as MonthPoint[],
        statusData: [] as StatusPoint[],
      },
);

const formatMoney = (value: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value ?? 0);
</script>

<template>
  <div>
    <PageHeader title="Dashboard" :description="welcomeDescription" />

    <div class="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        title="Total Patients"
        :value="metrics.totalPatients.toLocaleString()"
        :change="metrics.totalPatientsChange"
        :change-type="metrics.totalPatientsChangeType"
        :icon="Users"
        variant="primary"
      />
      <StatCard
        title="Active Treatments"
        :value="metrics.activeTreatments.toLocaleString()"
        :change="metrics.activeTreatmentsChange"
        :change-type="metrics.activeTreatmentsChangeType"
        :icon="Activity"
        variant="success"
      />
      <StatCard
        title="Unpaid Bills"
        :value="formatMoney(metrics.unpaidBills)"
        :change="metrics.unpaidBillsChange"
        :change-type="metrics.unpaidBillsChangeType"
        :icon="CreditCard"
        variant="destructive"
      />
      <StatCard
        title="Monthly Revenue"
        :value="formatMoney(metrics.monthlyRevenue)"
        :change="metrics.monthlyRevenueChange"
        :change-type="metrics.monthlyRevenueChangeType"
        :icon="TrendingUp"
        variant="warning"
      />
    </div>

    <div class="mb-8 grid gap-6 lg:grid-cols-3">
      <div
        class="md:col-span-2 rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <h3 class="mb-4 font-heading text-base font-semibold text-foreground">
          Revenue Overview
        </h3>
        <RevenueOverviewChart :data="metrics.monthlyData" />
      </div>

      <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h3 class="mb-4 font-heading text-base font-semibold text-foreground">
          Patient Status
        </h3>
        <PatientStatusChart :data="metrics.statusData" />
        <div class="mt-2 flex flex-col gap-2">
          <div
            v-for="item in metrics.statusData"
            :key="item.name"
            class="flex items-center justify-between text-sm"
          >
            <div class="flex items-center gap-2">
              <span
                class="h-2.5 w-2.5 rounded-full"
                :style="{ backgroundColor: item.color }"
              />
              <span class="text-muted-foreground">{{ item.name }}</span>
            </div>
            <span class="font-semibold text-foreground">{{ item.value }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
