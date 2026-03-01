<script setup lang="ts">
import {
  CreditCard,
  Calendar,
  AlertTriangle,
  CheckCircle,
  History,
  Tag,
  Building2,
  Ban,
} from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import { useAuthStore } from "~/stores/auth";

definePageMeta({ layout: "dashboard" });

type SubscriptionStatus = "active" | "suspended" | "cancelled";

type Subscription = {
  id: string;
  plan_name: string;
  standard_price: number;
  discounted_price: number | null;
  discount_end_date: string | null;
  current_price: number;
  status: SubscriptionStatus;
  start_date: string;
  next_billing_date: string;
  days_until_billing: number;
  is_discount_active: boolean;
  formatted_price: string;
};

type BillingSummary = {
  subscription_id: string;
  plan_name: string;
  current_price: number;
  standard_price: number;
  discounted_price: number | null;
  is_discount_active: boolean;
  discount_end_date: string | null;
  start_date: string;
  next_billing_date: string;
  days_until_billing: number;
  status: SubscriptionStatus;
  total_paid_to_date: number;
  outstanding_amount: number;
  last_payment_date: string | null;
  recent_payments: Array<{
    id: string;
    amount_paid: number;
    payment_method: string;
    payment_date: string;
    billing_period: string;
  }>;
};

const auth = useAuthStore();
const route = useRoute();

const { data, pending, error, refresh } = useLazyFetch<{
  subscription: Subscription | null;
  billing: BillingSummary | null;
  user_role: string;
  can_manage_subscription: boolean;
}>("/api/subscription");

const isPaystackLoading = ref(false);
const paystackError = ref<string | null>(null);

const subscription = computed(() => data.value?.subscription);
const billing = computed(() => data.value?.billing);
const canManage = computed(() => data.value?.can_manage_subscription ?? false);

const isSuspended = computed(() => subscription.value?.status === "suspended");
const isActive = computed(() => subscription.value?.status === "active");

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-NG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const formatMoney = (amount: number) => {
  return `₦${amount.toLocaleString("en-NG")}`;
};

async function payWithPaystack() {
  if (!canManage.value) return;

  isPaystackLoading.value = true;
  paystackError.value = null;

  try {
    const res = await $fetch<{ authorization_url: string; reference: string }>(
      "/api/subscription/paystack/init",
      { method: "POST" },
    );

    if (!res?.authorization_url) {
      throw new Error("Paystack initialization failed");
    }

    await navigateTo(res.authorization_url, { external: true });
  } catch (e: any) {
    paystackError.value =
      e?.data?.statusMessage ||
      e?.data?.message ||
      e?.message ||
      "Failed to start Paystack payment";
  } finally {
    isPaystackLoading.value = false;
  }
}

onMounted(async () => {
  const paymentStatus = String(route.query.payment || "");
  const ref = String(route.query.ref || "");

  if (paymentStatus === "success" && ref) {
    try {
      await $fetch("/api/subscription/paystack/verify", {
        method: "POST",
        body: { reference: ref },
      });
      await refresh();
    } catch (e: any) {
      paystackError.value =
        e?.data?.statusMessage ||
        e?.data?.message ||
        e?.message ||
        "Payment verification failed";
    } finally {
      await navigateTo("/dashboard/subscription", { replace: true });
    }
  }
});
</script>

<template>
  <div>
    <PageHeader
      title="Subscription & Billing"
      description="Manage your hospital's subscription plan"
    />

    <!-- Loading State -->
    <div v-if="pending" class="py-12 text-center">
      <div
        class="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent"
      />
      <p class="text-muted-foreground">Loading subscription details...</p>
    </div>

    <!-- Error State -->
    <div
      v-else-if="error"
      class="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive"
    >
      Failed to load subscription details: {{ error.message }}
      <Button variant="outline" size="sm" class="ml-2" @click="refresh()">
        Retry
      </Button>
    </div>

    <!-- Suspended Warning -->
    <div
      v-else-if="isSuspended"
      class="mb-6 rounded-lg border border-destructive bg-destructive/10 p-4"
    >
      <div class="flex items-center gap-3">
        <Ban class="h-5 w-5 text-destructive" />
        <div>
          <p class="font-medium text-destructive">Subscription Suspended</p>
          <p class="text-sm text-destructive/80">
            Your subscription has been suspended due to non-payment. Please
            settle your outstanding balance to restore access.
          </p>
        </div>
      </div>
    </div>

    <!-- No Subscription -->
    <div
      v-else-if="!subscription"
      class="rounded-lg border border-border bg-card p-8 text-center"
    >
      <CreditCard class="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
      <h3 class="mb-2 font-semibold">No Active Subscription</h3>
      <p class="mb-4 text-sm text-muted-foreground">
        Contact your administrator to set up a subscription plan.
      </p>
    </div>

    <!-- Subscription Details -->
    <div v-else class="grid gap-6 lg:grid-cols-3">
      <!-- Plan Overview -->
      <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div class="mb-4 flex items-center gap-3">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"
          >
            <Building2 class="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 class="font-semibold">{{ subscription.plan_name }} Plan</h3>
            <p class="text-sm text-muted-foreground">
              <span
                :class="{
                  'text-green-600': isActive,
                  'text-destructive': isSuspended,
                }"
                class="flex items-center gap-1"
              >
                <CheckCircle v-if="isActive" class="h-3.5 w-3.5" />
                <Ban v-else class="h-3.5 w-3.5" />
                {{
                  subscription.status.charAt(0).toUpperCase() +
                  subscription.status.slice(1)
                }}
              </span>
            </p>
          </div>
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm text-muted-foreground">Current Price</span>
            <span class="font-semibold"
              >{{ subscription.formatted_price }}/month</span
            >
          </div>

          <div
            v-if="
              subscription.is_discount_active && subscription.discounted_price
            "
            class="rounded-lg bg-green-50 p-3 dark:bg-green-950/30"
          >
            <div
              class="flex items-center gap-2 text-green-700 dark:text-green-400"
            >
              <Tag class="h-4 w-4" />
              <span class="text-sm font-medium"
                >Early Adopter Discount Active</span
              >
            </div>
            <p class="mt-1 text-xs text-green-600/80 dark:text-green-400/80">
              Discount ends {{ formatDate(subscription.discount_end_date!) }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground">
              Standard price: {{ formatMoney(subscription.standard_price) }}
            </p>
          </div>

          <div class="flex items-center justify-between">
            <span class="text-sm text-muted-foreground">Started</span>
            <span class="text-sm">{{
              formatDate(subscription.start_date)
            }}</span>
          </div>
        </div>
      </div>

      <!-- Billing Status -->
      <div class="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div class="mb-4 flex items-center gap-3">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500/10"
          >
            <Calendar class="h-5 w-5 text-orange-500" />
          </div>
          <div>
            <h3 class="font-semibold">Billing Status</h3>
            <p class="text-sm text-muted-foreground">Next payment due</p>
          </div>
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm text-muted-foreground">Next Billing Date</span>
            <span class="font-medium">{{
              billing ? formatDate(billing.next_billing_date) : "N/A"
            }}</span>
          </div>

          <div class="flex items-center justify-between">
            <span class="text-sm text-muted-foreground">Days Remaining</span>
            <span
              :class="{
                'text-orange-600':
                  billing &&
                  billing.days_until_billing <= 7 &&
                  billing.days_until_billing > 0,
                'text-destructive': billing && billing.days_until_billing === 0,
              }"
              class="font-medium"
            >
              {{ billing?.days_until_billing ?? 0 }} days
            </span>
          </div>

          <div
            v-if="billing && billing.outstanding_amount > 0"
            class="rounded-lg bg-destructive/10 p-3"
          >
            <div class="flex items-center gap-2 text-destructive">
              <AlertTriangle class="h-4 w-4" />
              <span class="text-sm font-medium">Outstanding Balance</span>
            </div>
            <p class="mt-1 text-lg font-bold text-destructive">
              {{ formatMoney(billing.outstanding_amount) }}
            </p>
          </div>

          <div v-if="billing && canManage" class="pt-2">
            <div
              v-if="paystackError"
              class="mb-2 rounded-lg border border-destructive bg-destructive/10 p-2 text-xs text-destructive"
            >
              {{ paystackError }}
            </div>
            <Button
              class="w-full"
              :variant="billing.outstanding_amount > 0 ? 'default' : 'outline'"
              :disabled="isPaystackLoading"
              @click="payWithPaystack"
            >
              <CreditCard class="mr-2 h-4 w-4" />
              {{
                isPaystackLoading
                  ? "Redirecting..."
                  : billing.outstanding_amount > 0
                    ? "Pay Now (Paystack)"
                    : "Pay Now (Paystack)"
              }}
            </Button>
          </div>
        </div>
      </div>

      <!-- Payment Summary -->
      <div
        class="flex h-[320px] flex-col rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <div class="mb-4 flex items-center gap-3">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10"
          >
            <History class="h-5 w-5 text-green-500" />
          </div>
          <div>
            <h3 class="font-semibold">Payment History</h3>
            <p class="text-sm text-muted-foreground">
              {{ billing?.recent_payments?.length || 0 }} payments recorded
            </p>
          </div>
        </div>

        <div class="flex flex-1 flex-col space-y-3 overflow-hidden">
          <div class="flex items-center justify-between">
            <span class="text-sm text-muted-foreground"
              >Total Paid (All Time)</span
            >
            <span class="font-medium text-green-600">
              {{ billing ? formatMoney(billing.total_paid_to_date) : "₦0" }}
            </span>
          </div>

          <div class="flex items-center justify-between">
            <span class="text-sm text-muted-foreground">Last Payment</span>
            <span class="text-sm">
              {{
                billing?.last_payment_date
                  ? formatDate(billing.last_payment_date)
                  : "Never"
              }}
            </span>
          </div>

          <!-- Recent Payments Mini List -->
          <div
            v-if="billing?.recent_payments?.length"
            class="subscription-payments-scroll mt-4 flex-1 space-y-2 overflow-y-auto pr-1"
          >
            <p class="text-xs font-medium text-muted-foreground">
              Recent Payments
            </p>
            <div
              v-for="payment in billing.recent_payments"
              :key="payment.id"
              class="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
            >
              <div>
                <p class="text-sm font-medium">
                  {{ formatMoney(payment.amount_paid) }}
                </p>
                <p class="text-xs text-muted-foreground">
                  {{ payment.payment_method }}
                </p>
              </div>
              <span class="text-xs text-muted-foreground">
                {{ new Date(payment.payment_date).toLocaleDateString() }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
