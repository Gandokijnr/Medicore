<script setup lang="ts">
import {
  Plus,
  Search,
  CreditCard,
  DollarSign,
  AlertTriangle,
  TrendingUp,
  Download,
  Trash2,
  CheckCircle,
} from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import AddBillModal from "~/components/AddBillModal.vue";
import RecordPaymentModal from "~/components/RecordPaymentModal.vue";

definePageMeta({ layout: "dashboard" });

type BillStatus = "paid" | "partial" | "unpaid";

interface Bill {
  id: string;
  tenant_id: string;
  patient_id: string;
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: BillStatus;
  created_at: string;
  patient: { full_name: string } | null;
}

interface Patient {
  id: string;
  full_name: string;
}

const query = ref("");
const isAddModalOpen = ref(false);
const isPaymentModalOpen = ref(false);
const selectedBill = ref<Bill | null>(null);

const canRecordPayments = ref(false);

onMounted(async () => {
  try {
    const user = await $fetch("/api/auth/user");
    canRecordPayments.value = ["admin", "accountant", "doctor"].includes(
      user?.role,
    );
  } catch {
    canRecordPayments.value = false;
  }
});

// Fetch bills
const {
  data: bills,
  pending,
  error,
  refresh,
} = useLazyFetch<Bill[]>("/api/bills", {
  query: computed(() => ({
    search: query.value || undefined,
  })),
  watch: [query],
});

// Fetch patients for the dropdown
const { data: patients } = useLazyFetch<Patient[]>("/api/patients");

// Calculate statistics
const stats = computed(() => {
  const billList = bills.value || [];
  const totalRevenue = billList.reduce((sum, b) => sum + b.total_amount, 0);
  const totalPaid = billList.reduce((sum, b) => sum + b.amount_paid, 0);
  const outstanding = billList.reduce((sum, b) => sum + b.balance, 0);
  const avgBill = billList.length > 0 ? totalRevenue / billList.length : 0;

  return {
    totalRevenue,
    outstanding,
    paidThisMonth: totalPaid,
    avgBill,
  };
});

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function onAddBill(data: { patient_id: string; total_amount: number }) {
  try {
    await $fetch("/api/bills", {
      method: "POST",
      body: data,
    });
    await refresh();
    isAddModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to create bill:", e);
    alert(e?.message || "Failed to create bill");
  }
}

function openPaymentModal(bill: Bill) {
  if (!canRecordPayments.value) return;
  selectedBill.value = bill;
  isPaymentModalOpen.value = true;
}

async function onRecordPayment(data: {
  bill_id: string;
  amount: number;
  payment_method: string;
}) {
  try {
    await $fetch("/api/payments", {
      method: "POST",
      body: data,
    });
    await refresh();
    isPaymentModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to record payment:", e);
    alert(e?.message || "Failed to record payment");
  }
}

async function onDeleteBill(bill: Bill) {
  const patientName = bill.patient?.full_name || "this patient";
  if (
    !confirm(`Are you sure you want to delete the bill for ${patientName}?`)
  ) {
    return;
  }
  try {
    await $fetch(`/api/bills/${bill.id}`, {
      method: "DELETE",
    });
    await refresh();
  } catch (e: any) {
    console.error("Failed to delete bill:", e);
    alert(e?.message || "Failed to delete bill");
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Billing & Payments"
      description="Manage bills, payments, and invoices"
    >
      <template #actions>
        <Button
          class="gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/90"
          :disabled="pending"
          @click="isAddModalOpen = true"
        >
          <Plus class="h-4 w-4" />
          Create Bill
        </Button>
      </template>
    </PageHeader>

    <div class="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        title="Total Revenue"
        :value="`₦${stats.totalRevenue.toLocaleString()}`"
        :icon="DollarSign"
        variant="success"
      />
      <StatCard
        title="Outstanding"
        :value="`₦${stats.outstanding.toLocaleString()}`"
        :icon="AlertTriangle"
        variant="destructive"
      />
      <StatCard
        title="Paid This Month"
        :value="`₦${stats.paidThisMonth.toLocaleString()}`"
        :icon="CreditCard"
        variant="primary"
      />
      <StatCard
        title="Avg. Bill Amount"
        :value="`₦${stats.avgBill.toLocaleString(undefined, { maximumFractionDigits: 0 })}`"
        :icon="TrendingUp"
        variant="warning"
      />
    </div>

    <div class="mb-6 relative max-w-md">
      <Search
        class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input v-model="query" placeholder="Search bills..." class="pl-10" />
    </div>

    <!-- Loading State -->
    <div v-if="pending" class="py-12 text-center text-muted-foreground">
      <div
        class="mb-2 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent mx-auto"
      />
      Loading bills...
    </div>

    <!-- Error State -->
    <div
      v-else-if="error"
      class="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive"
    >
      Failed to load bills: {{ error.message }}
      <Button variant="outline" size="sm" class="ml-2" @click="refresh()"
        >Retry</Button
      >
    </div>

    <!-- Empty State -->
    <div
      v-else-if="bills?.length === 0"
      class="py-12 text-center text-muted-foreground"
    >
      No bills found. Create a new bill to get started.
    </div>

    <!-- Bills Table -->
    <div v-else class="rounded-xl border border-border bg-card shadow-sm">
      <div class="divide-y divide-border md:hidden">
        <div v-for="b in bills" :key="b.id" class="p-4">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold text-foreground">
                Invoice {{ b.id.slice(0, 8).toUpperCase() }}
              </div>
              <div class="mt-1 text-xs text-muted-foreground truncate">
                {{ b.patient?.full_name || "Unknown Patient" }}
              </div>

              <div class="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <div
                    class="text-[11px] uppercase tracking-wider text-muted-foreground"
                  >
                    Total
                  </div>
                  <div class="text-sm font-medium text-foreground">
                    ₦{{ b.total_amount.toLocaleString() }}
                  </div>
                </div>
                <div>
                  <div
                    class="text-[11px] uppercase tracking-wider text-muted-foreground"
                  >
                    Paid
                  </div>
                  <div class="text-sm text-muted-foreground">
                    ₦{{ b.amount_paid.toLocaleString() }}
                  </div>
                </div>
                <div>
                  <div
                    class="text-[11px] uppercase tracking-wider text-muted-foreground"
                  >
                    Balance
                  </div>
                  <div
                    class="text-sm font-semibold"
                    :class="
                      b.balance > 0 ? 'text-destructive' : 'text-green-600'
                    "
                  >
                    ₦{{ b.balance.toLocaleString() }}
                  </div>
                </div>
                <div>
                  <div
                    class="text-[11px] uppercase tracking-wider text-muted-foreground"
                  >
                    Date
                  </div>
                  <div class="text-sm text-muted-foreground">
                    {{ formatDate(b.created_at) }}
                  </div>
                </div>
              </div>

              <div class="mt-3 flex items-center gap-2">
                <StatusBadge :status="b.status" />
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <button
                v-if="canRecordPayments && b.balance > 0"
                class="rounded-lg p-2 text-muted-foreground hover:bg-green-100 hover:text-green-700"
                type="button"
                @click="openPaymentModal(b)"
                title="Record Payment"
              >
                <CheckCircle class="h-4 w-4" />
              </button>
              <button
                class="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                title="Download Invoice"
              >
                <Download class="h-4 w-4" />
              </button>
              <button
                class="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                type="button"
                @click="onDeleteBill(b)"
                title="Delete"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="hidden w-full overflow-x-auto md:block">
        <table class="w-full min-w-[900px]">
          <thead>
            <tr class="border-b border-border bg-muted/50">
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Invoice
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Patient
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Total
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Paid
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Balance
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Status
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Date
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              />
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr
              v-for="b in bills"
              :key="b.id"
              class="transition-colors hover:bg-muted/30"
            >
              <td
                class="px-3 sm:px-5 py-3.5 text-sm font-medium text-foreground whitespace-nowrap"
              >
                {{ b.id.slice(0, 8).toUpperCase() }}
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-sm text-foreground whitespace-nowrap"
              >
                {{ b.patient?.full_name || "Unknown Patient" }}
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-right text-sm font-medium text-foreground whitespace-nowrap"
              >
                ₦{{ b.total_amount.toLocaleString() }}
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-right text-sm text-muted-foreground whitespace-nowrap"
              >
                ₦{{ b.amount_paid.toLocaleString() }}
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-right text-sm font-semibold whitespace-nowrap"
                :class="b.balance > 0 ? 'text-destructive' : 'text-green-600'"
              >
                ₦{{ b.balance.toLocaleString() }}
              </td>
              <td class="px-3 sm:px-5 py-3.5 whitespace-nowrap">
                <StatusBadge :status="b.status" />
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap"
              >
                {{ formatDate(b.created_at) }}
              </td>
              <td class="px-3 sm:px-5 py-3.5 text-right whitespace-nowrap">
                <div class="flex items-center justify-end gap-1">
                  <button
                    v-if="canRecordPayments && b.balance > 0"
                    class="rounded-lg p-1.5 text-muted-foreground hover:bg-green-100 hover:text-green-700"
                    type="button"
                    @click="openPaymentModal(b)"
                    title="Record Payment"
                  >
                    <CheckCircle class="h-4 w-4" />
                  </button>
                  <button
                    class="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    type="button"
                    title="Download Invoice"
                  >
                    <Download class="h-4 w-4" />
                  </button>
                  <button
                    class="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    type="button"
                    @click="onDeleteBill(b)"
                    title="Delete"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <AddBillModal
      v-model:open="isAddModalOpen"
      :patients="patients || []"
      @submit="onAddBill"
    />
    <RecordPaymentModal
      v-model:open="isPaymentModalOpen"
      :bill="selectedBill"
      @submit="onRecordPayment"
    />
  </div>
</template>
