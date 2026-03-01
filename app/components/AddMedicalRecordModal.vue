<script setup lang="ts">
import { Upload, X } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import Dialog from "~/components/ui/Dialog.vue";

interface Patient {
  id: string;
  full_name: string;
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

interface FileUpload {
  file: File;
  description: string;
}

const props = defineProps<{
  open: boolean;
  patients: Patient[];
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
      patient_id: string;
      doctor_ids?: string[];
      nurse_ids?: string[];
      sickness: string;
      diagnosis: string;
      treatment_plan: string;
      status: "ongoing" | "recovered";
      files: { file: File; description: string }[];
    },
  ];
}>();

const patientId = ref("");
const selectedDoctorIds = ref<string[]>([]);
const selectedNurseIds = ref<string[]>([]);
const sickness = ref("");
const diagnosis = ref("");
const treatmentPlan = ref("");
const status = ref<"ongoing" | "recovered">("ongoing");
const files = ref<FileUpload[]>([]);

const isSubmitting = ref(false);
const error = ref<string | null>(null);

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

function resetForm() {
  patientId.value = "";
  selectedDoctorIds.value = [];
  selectedNurseIds.value = [];
  sickness.value = "";
  diagnosis.value = "";
  treatmentPlan.value = "";
  status.value = "ongoing";
  files.value = [];
  error.value = null;
}

function onClose() {
  emit("update:open", false);
  resetForm();
}

function onFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files) {
    for (const file of input.files) {
      files.value.push({ file, description: "" });
    }
  }
  input.value = "";
}

function removeFile(index: number) {
  files.value.splice(index, 1);
}

async function onSubmit() {
  if (!patientId.value) {
    error.value = "Please select a patient";
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    emit("submit", {
      patient_id: patientId.value,
      doctor_ids: props.canAssignDoctors ? selectedDoctorIds.value : undefined,
      nurse_ids: props.canAssignNurses ? selectedNurseIds.value : undefined,
      sickness: sickness.value.trim(),
      diagnosis: diagnosis.value.trim(),
      treatment_plan: treatmentPlan.value.trim(),
      status: status.value,
      files: files.value,
    });
    onClose();
  } catch (e) {
    error.value = "Failed to create medical record";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Dialog
    :open="open"
    title="New Medical Record"
    description="Create a new medical record for a patient."
    @update:open="$emit('update:open', $event)"
    @close="resetForm"
  >
    <form
      @submit.prevent="onSubmit"
      class="space-y-4 max-h-[70vh] overflow-y-auto pr-1"
    >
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

      <div v-if="canAssignDoctors || canAssignNurses" class="space-y-4">
        <div v-if="canAssignDoctors" class="space-y-2">
          <label class="text-sm font-medium text-foreground"
            >Assign Doctors</label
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
            >Assign Nurses</label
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

      <!-- File Upload Section -->
      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground"
          >Treatment Files</label
        >
        <div
          class="border-2 border-dashed border-border rounded-lg p-4 text-center hover:border-primary/50 transition-colors"
        >
          <input
            type="file"
            multiple
            class="hidden"
            id="file-upload"
            @change="onFileSelect"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif"
          />
          <label
            for="file-upload"
            class="cursor-pointer flex flex-col items-center gap-2"
          >
            <Upload class="h-8 w-8 text-muted-foreground" />
            <span class="text-sm text-muted-foreground"
              >Click to upload files</span
            >
            <span class="text-xs text-muted-foreground"
              >PDF, Word, Images up to 10MB</span
            >
          </label>
        </div>

        <!-- Selected Files List -->
        <div v-if="files.length > 0" class="space-y-2 mt-2">
          <div
            v-for="(fileUpload, index) in files"
            :key="index"
            class="flex items-center gap-2 p-2 bg-muted rounded-lg"
          >
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium truncate">
                {{ fileUpload.file.name }}
              </p>
              <p class="text-xs text-muted-foreground">
                {{ (fileUpload.file.size / 1024).toFixed(1) }} KB
              </p>
            </div>
            <input
              v-model="fileUpload.description"
              type="text"
              placeholder="Description (optional)"
              class="flex-1 text-sm px-2 py-1 rounded border border-input bg-background"
            />
            <button
              type="button"
              class="p-1 text-muted-foreground hover:text-destructive"
              @click="removeFile(index)"
            >
              <X class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        class="flex justify-end gap-2 pt-4 sticky bottom-0 bg-background pb-2"
      >
        <Button
          type="button"
          variant="outline"
          @click="onClose"
          :disabled="isSubmitting"
        >
          Cancel
        </Button>
        <Button type="submit" :disabled="isSubmitting || !patientId">
          {{ isSubmitting ? "Creating..." : "Create Record" }}
        </Button>
      </div>
    </form>
  </Dialog>
</template>
