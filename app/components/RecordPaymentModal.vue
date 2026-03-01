<script setup lang="ts">
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import Dialog from "~/components/ui/Dialog.vue";

interface Bill {
  id: string;
  patient: { full_name: string } | null;
  total_amount: number;
  amount_paid: number;
  balance: number;
}

const props = defineProps<{
  open: boolean;
  bill: Bill | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [
    data: {
      bill_id: string;
      amount: number;
      payment_method: string;
    },
  ];
}>();

const amount = ref<string>("");
const paymentMethod = ref<string>("");

const isSubmitting = ref(false);
const error = ref<string | null>(null);

watch(
  () => props.bill,
  (bill) => {
    if (bill) {
      // Default to remaining balance
      amount.value = bill.balance > 0 ? bill.balance.toString() : "";
    }
  },
  { immediate: true },
);

function resetForm() {
  amount.value = props.bill?.balance ? props.bill.balance.toString() : "";
  paymentMethod.value = "";
  error.value = null;
}

function onClose() {
  emit("update:open", false);
  error.value = null;
}

async function onSubmit() {
  if (!props.bill) {
    error.value = "No bill selected";
    return;
  }

  const paymentAmount = parseFloat(amount.value);
  if (isNaN(paymentAmount) || paymentAmount <= 0) {
    error.value = "Please enter a valid amount";
    return;
  }

  if (paymentAmount > props.bill.balance) {
    error.value = `Amount cannot exceed remaining balance of ₦${props.bill.balance.toFixed(2)}`;
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    emit("submit", {
      bill_id: props.bill.id,
      amount: paymentAmount,
      payment_method: paymentMethod.value.trim(),
    });
    onClose();
  } catch (e) {
    error.value = "Failed to record payment";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Dialog
    :open="open"
    title="Record Payment"
    :description="
      bill?.patient?.full_name
        ? `Recording payment for ${bill.patient.full_name}`
        : 'Record a payment for this bill'
    "
    @update:open="$emit('update:open', $event)"
    @close="error = null"
  >
    <form @submit.prevent="onSubmit" class="space-y-4">
      <div
        v-if="error"
        class="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
      >
        {{ error }}
      </div>

      <div v-if="bill" class="bg-muted p-3 rounded-lg space-y-1">
        <div class="flex justify-between text-sm">
          <span class="text-muted-foreground">Total Amount:</span>
          <span class="font-medium"
            >₦{{ bill.total_amount.toLocaleString() }}</span
          >
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-muted-foreground">Amount Paid:</span>
          <span class="font-medium"
            >₦{{ bill.amount_paid.toLocaleString() }}</span
          >
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-muted-foreground">Remaining Balance:</span>
          <span class="font-medium text-destructive"
            >₦{{ bill.balance.toLocaleString() }}</span
          >
        </div>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">
          Payment Amount <span class="text-destructive">*</span>
        </label>
        <div class="relative">
          <span
            class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            >₦</span
          >
          <Input
            v-model="amount"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            class="pl-7"
            required
          />
        </div>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground"
          >Payment Method</label
        >
        <select
          v-model="paymentMethod"
          class="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">Select method</option>
          <option value="Cash">Cash</option>
          <option value="Credit Card">Credit Card</option>
          <option value="Debit Card">Debit Card</option>
          <option value="Bank Transfer">Bank Transfer</option>
          <option value="Insurance">Insurance</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <div class="flex justify-end gap-2 pt-4">
        <Button
          type="button"
          variant="outline"
          @click="onClose"
          :disabled="isSubmitting"
        >
          Cancel
        </Button>
        <Button type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "Recording..." : "Record Payment" }}
        </Button>
      </div>
    </form>
  </Dialog>
</template>
