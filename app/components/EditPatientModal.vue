<script setup lang="ts">
import { X } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import Dialog from "~/components/ui/Dialog.vue";

interface Patient {
  id: string;
  full_name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  status: "admitted" | "discharged" | "recovered";
}

const props = defineProps<{
  open: boolean;
  patient: Patient | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [
    data: {
      id: string;
      full_name: string;
      age: number | null;
      gender: string | null;
      phone: string | null;
      address: string | null;
      status: "admitted" | "discharged" | "recovered";
    },
  ];
}>();

const fullName = ref("");
const age = ref<string>("");
const gender = ref<string>("");
const phone = ref("");
const address = ref("");
const status = ref<"admitted" | "discharged" | "recovered">("admitted");

const isSubmitting = ref(false);
const error = ref<string | null>(null);

watch(
  () => props.patient,
  (patient) => {
    if (patient) {
      fullName.value = patient.full_name;
      age.value = patient.age?.toString() ?? "";
      gender.value = patient.gender ?? "";
      phone.value = patient.phone ?? "";
      address.value = patient.address ?? "";
      status.value = patient.status;
    }
  },
  { immediate: true }
);

function onClose() {
  emit("update:open", false);
  error.value = null;
}

async function onSubmit() {
  if (!fullName.value.trim()) {
    error.value = "Patient name is required";
    return;
  }

  if (!props.patient) {
    error.value = "No patient selected";
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    emit("submit", {
      id: props.patient.id,
      full_name: fullName.value.trim(),
      age: age.value ? parseInt(age.value, 10) : null,
      gender: gender.value || null,
      phone: phone.value.trim() || null,
      address: address.value.trim() || null,
      status: status.value,
    });
    onClose();
  } catch (e) {
    error.value = "Failed to update patient";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Dialog
    :open="open"
    title="Edit Patient"
    description="Update the patient's details below."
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

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">
          Full Name <span class="text-destructive">*</span>
        </label>
        <Input v-model="fullName" placeholder="Enter patient name" required />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="space-y-2">
          <label class="text-sm font-medium text-foreground">Age</label>
          <Input
            v-model="age"
            type="number"
            placeholder="Years"
            min="0"
            max="150"
          />
        </div>

        <div class="space-y-2">
          <label class="text-sm font-medium text-foreground">Gender</label>
          <select
            v-model="gender"
            class="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Select</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Phone</label>
        <Input v-model="phone" type="tel" placeholder="+1 555-0000" />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Address</label>
        <Input v-model="address" placeholder="Enter address" />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Status</label>
        <select
          v-model="status"
          class="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="admitted">Admitted</option>
          <option value="discharged">Discharged</option>
          <option value="recovered">Recovered</option>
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
        <Button type="submit" :disabled="isSubmitting || !fullName.trim()">
          {{ isSubmitting ? "Saving..." : "Save Changes" }}
        </Button>
      </div>
    </form>
  </Dialog>
</template>
