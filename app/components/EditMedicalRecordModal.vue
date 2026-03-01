<script setup lang="ts">
import { X } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import Dialog from "~/components/ui/Dialog.vue";

interface MedicalRecord {
  id: string;
  patient_id: string;
  sickness: string | null;
  diagnosis: string | null;
  treatment_plan: string | null;
  doctor_id: string | null;
  doctor_ids?: string[];
  nurse_ids?: string[];
  status: "ongoing" | "recovered";
  patient?: { full_name: string } | null;
}

interface Doctor {
  id: string;
  full_name: string;
}

interface Clinician {
  id: string;
  full_name: string;
  role: "admin" | "doctor" | "nurse";
}

interface PatientFile {
  id: string;
  file_name: string;
  file_type: string | null;
  file_size: number | null;
  description: string | null;
  uploader?: { full_name: string } | null;
}

const props = defineProps<{
  open: boolean;
  record: MedicalRecord | null;
  doctors: Doctor[];
  clinicians: Clinician[];
  isAdmin: boolean;
  canAssignDoctors: boolean;
  canAssignNurses: boolean;
  currentUserId: string | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [
    data: {
      id: string;
      sickness: string;
      diagnosis: string;
      treatment_plan: string;
      status: "ongoing" | "recovered";
      doctor_ids?: string[];
      nurse_ids?: string[];
    },
  ];
  "delete-file": [fileId: string];
}>();

const sickness = ref("");
const diagnosis = ref("");
const treatmentPlan = ref("");
const selectedDoctorIds = ref<string[]>([]);
const selectedNurseIds = ref<string[]>([]);
const status = ref<"ongoing" | "recovered">("ongoing");

const isSubmitting = ref(false);
const error = ref<string | null>(null);

watch(
  () => props.record,
  (record) => {
    if (record) {
      sickness.value = record.sickness ?? "";
      diagnosis.value = record.diagnosis ?? "";
      treatmentPlan.value = record.treatment_plan ?? "";
      selectedDoctorIds.value =
        record.doctor_ids && record.doctor_ids.length > 0
          ? [...record.doctor_ids]
          : record.doctor_id
            ? [record.doctor_id]
            : [];
      selectedNurseIds.value = record.nurse_ids ? [...record.nurse_ids] : [];
      status.value = record.status;
    }
  },
  { immediate: true },
);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    if (props.canAssignDoctors && props.currentUserId) {
      if (!selectedDoctorIds.value.includes(props.currentUserId)) {
        selectedDoctorIds.value = [
          props.currentUserId,
          ...selectedDoctorIds.value,
        ];
      }
    }
  },
);

function onClose() {
  emit("update:open", false);
  error.value = null;
}

async function onSubmit() {
  if (!props.record) {
    error.value = "No record selected";
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    emit("submit", {
      id: props.record.id,
      sickness: sickness.value.trim(),
      diagnosis: diagnosis.value.trim(),
      treatment_plan: treatmentPlan.value.trim(),
      status: status.value,
      doctor_ids: props.canAssignDoctors ? selectedDoctorIds.value : undefined,
      nurse_ids: props.canAssignNurses ? selectedNurseIds.value : undefined,
    });
    onClose();
  } catch (e) {
    error.value = "Failed to update medical record";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Dialog
    :open="open"
    title="Edit Medical Record"
    :description="
      record?.patient?.full_name
        ? `Updating record for ${record.patient.full_name}`
        : 'Update the medical record details'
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

      <div v-if="canAssignDoctors || canAssignNurses" class="space-y-4">
        <div v-if="canAssignDoctors" class="space-y-2">
          <label class="text-sm font-medium text-foreground"
            >Assigned Doctors</label
          >
          <div class="space-y-2 rounded-lg border border-border p-3">
            <label
              v-for="c in clinicians.filter(
                (x) => x.role === 'doctor' || x.role === 'admin',
              )"
              :key="c.id"
              class="flex items-center gap-2 text-sm text-foreground"
            >
              <input
                v-model="selectedDoctorIds"
                type="checkbox"
                :value="c.id"
                class="h-4 w-4"
              />
              {{ c.full_name }}
            </label>
          </div>
        </div>

        <div v-if="canAssignNurses" class="space-y-2">
          <label class="text-sm font-medium text-foreground"
            >Assigned Nurses</label
          >
          <div class="space-y-2 rounded-lg border border-border p-3">
            <label
              v-for="c in clinicians.filter((x) => x.role === 'nurse')"
              :key="c.id"
              class="flex items-center gap-2 text-sm text-foreground"
            >
              <input
                v-model="selectedNurseIds"
                type="checkbox"
                :value="c.id"
                class="h-4 w-4"
              />
              {{ c.full_name }}
            </label>
          </div>
        </div>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground"
          >Sickness/Condition</label
        >
        <Input v-model="sickness" placeholder="e.g., Pneumonia" />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Diagnosis</label>
        <textarea
          v-model="diagnosis"
          rows="2"
          class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="Enter diagnosis details..."
        />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground"
          >Treatment Plan</label
        >
        <textarea
          v-model="treatmentPlan"
          rows="2"
          class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="Enter treatment plan..."
        />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Status</label>
        <select
          v-model="status"
          class="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="ongoing">Ongoing</option>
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
        <Button type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? "Saving..." : "Save Changes" }}
        </Button>
      </div>
    </form>
  </Dialog>
</template>
