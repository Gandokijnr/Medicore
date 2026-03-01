<script setup lang="ts">
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import Dialog from "~/components/ui/Dialog.vue";

interface Patient {
  id: string;
  full_name: string;
}

const props = defineProps<{
  open: boolean;
  patients: Patient[];
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [
    data: {
      patient_id: string;
      total_amount: number;
    },
  ];
}>();

const patientId = ref("");
const totalAmount = ref<string>("");

const isSubmitting = ref(false);
const error = ref<string | null>(null);

function resetForm() {
  patientId.value = "";
  totalAmount.value = "";
  error.value = null;
}

function onClose() {
  emit("update:open", false);
  resetForm();
}

async function onSubmit() {
  if (!patientId.value) {
    error.value = "Please select a patient";
    return;
  }

  const amount = parseFloat(totalAmount.value);
  if (isNaN(amount) || amount <= 0) {
    error.value = "Please enter a valid amount";
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    emit("submit", {
      patient_id: patientId.value,
      total_amount: amount,
    });
    onClose();
  } catch (e) {
    error.value = "Failed to create bill";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Dialog
    :open="open"
    title="Create Bill"
    description="Create a new bill for a patient."
    @update:open="$emit('update:open', $event)"
    @close="resetForm"
  >
    <form @submit.prevent="onSubmit" class="space-y-4">
      <div
        v-if="error"
        class="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
      >
        {{ error }}
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">
          Patient <span class="text-destructive">*</span>
        </label>
        <select
          v-model="patientId"
          class="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          required
        >
          <option value="">Select a patient</option>
          <option v-for="p in patients" :key="p.id" :value="p.id">
            {{ p.full_name }}
          </option>
        </select>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">
          Total Amount <span class="text-destructive">*</span>
        </label>
        <div class="relative">
          <span
            class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            >₦</span
          >
          <Input
            v-model="totalAmount"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            class="pl-7"
            required
          />
        </div>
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
        <Button type="submit" :disabled="isSubmitting || !patientId">
          {{ isSubmitting ? "Creating..." : "Create Bill" }}
        </Button>
      </div>
    </form>
  </Dialog>
</template>
