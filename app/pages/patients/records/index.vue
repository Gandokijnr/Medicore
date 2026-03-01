<script setup lang="ts">
import { Plus, Search, Pencil, Trash2 } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import AddMedicalRecordModal from "~/components/AddMedicalRecordModal.vue";
import EditMedicalRecordModal from "~/components/EditMedicalRecordModal.vue";

definePageMeta({ layout: "dashboard" });

type RecordStatus = "ongoing" | "recovered";

interface MedicalRecord {
  id: string;
  tenant_id: string;
  patient_id: string;
  sickness: string | null;
  diagnosis: string | null;
  treatment_plan: string | null;
  doctor_id: string | null;
  doctor_ids?: string[];
  nurse_ids?: string[];
  status: RecordStatus;
  created_at: string;
  patient: { full_name: string } | null;
  doctor: { full_name: string } | null;
}

interface Patient {
  id: string;
  full_name: string;
}

interface Doctor {
  id: string;
  full_name: string;
  email: string;
  role: string;
}

interface Clinician {
  id: string;
  full_name: string;
  role: "admin" | "doctor" | "nurse";
}

const query = ref("");
const isAddModalOpen = ref(false);
const isEditModalOpen = ref(false);
const selectedRecord = ref<MedicalRecord | null>(null);
const isAdmin = ref(false);
const isDoctor = ref(false);
const currentUserId = ref<string | null>(null);

const {
  data: records,
  pending,
  error,
  refresh,
} = useLazyFetch<MedicalRecord[]>("/api/medical-records", {
  query: computed(() => ({
    search: query.value || undefined,
  })),
  watch: [query],
});

const { data: patients } = useLazyFetch<Patient[]>("/api/patients");
const { data: doctors } = useLazyFetch<Doctor[]>("/api/doctors");
const { data: clinicians } = useLazyFetch<Clinician[]>("/api/clinicians");

// Check if user is admin (for showing doctor assignment)
onMounted(async () => {
  try {
    const user = await $fetch("/api/auth/user");
    isAdmin.value = user?.role === "admin";
    isDoctor.value = user?.role === "doctor";
    currentUserId.value = user?.id ?? null;
  } catch (e) {
    isAdmin.value = false;
    isDoctor.value = false;
    currentUserId.value = null;
  }
});

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

async function onAddRecord(data: {
  patient_id: string;
  doctor_ids?: string[];
  nurse_ids?: string[];
  sickness: string;
  diagnosis: string;
  treatment_plan: string;
  status: "ongoing" | "recovered";
  files: { file: File; description: string }[];
}) {
  try {
    // Create the medical record first
    const record = await $fetch("/api/medical-records", {
      method: "POST",
      body: {
        patient_id: data.patient_id,
        doctor_ids: data.doctor_ids,
        nurse_ids: data.nurse_ids,
        sickness: data.sickness,
        diagnosis: data.diagnosis,
        treatment_plan: data.treatment_plan,
        status: data.status,
      },
    });

    // Upload files if any
    if (data.files?.length > 0 && record?.id) {
      for (const fileData of data.files) {
        const formData = new FormData();
        formData.append("file", fileData.file);
        formData.append("patient_id", data.patient_id);
        formData.append("medical_record_id", record.id);
        formData.append("description", fileData.description);

        await $fetch("/api/patient-files", {
          method: "POST",
          body: formData,
        });
      }
    }

    await refresh();
    isAddModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to create record:", e);
    alert(e?.message || "Failed to create medical record");
  }
}

function openEditModal(record: MedicalRecord) {
  selectedRecord.value = record;
  isEditModalOpen.value = true;
}

async function onEditRecord(data: {
  id: string;
  sickness: string;
  diagnosis: string;
  treatment_plan: string;
  status: "ongoing" | "recovered";
  doctor_ids?: string[];
  nurse_ids?: string[];
}) {
  try {
    await $fetch(`/api/medical-records/${data.id}`, {
      method: "PATCH",
      body: data,
    });
    await refresh();
    isEditModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to update record:", e);
    alert(e?.message || "Failed to update medical record");
  }
}

async function onDeleteRecord(record: MedicalRecord) {
  const patientName = record.patient?.full_name || "this patient";
  if (
    !confirm(
      `Are you sure you want to delete the medical record for ${patientName}?`,
    )
  ) {
    return;
  }
  try {
    await $fetch(`/api/medical-records/${record.id}`, {
      method: "DELETE",
    });
    await refresh();
  } catch (e: any) {
    console.error("Failed to delete record:", e);
    alert(e?.message || "Failed to delete medical record");
  }
}
</script>

<template>
  <div>
    <PageHeader
      title="Medical Records"
      description="View and manage patient medical records"
    >
      <template #actions>
        <Button
          class="gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/90"
          :disabled="pending"
          @click="isAddModalOpen = true"
        >
          <Plus class="h-4 w-4" />
          New Record
        </Button>
      </template>
    </PageHeader>

    <div class="mb-6 relative max-w-md">
      <Search
        class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input v-model="query" placeholder="Search records..." class="pl-10" />
    </div>

    <div v-if="pending" class="py-12 text-center text-muted-foreground">
      <div
        class="mb-2 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent mx-auto"
      />
      Loading medical records...
    </div>

    <div
      v-else-if="error"
      class="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive"
    >
      Failed to load medical records: {{ error.message }}
      <Button variant="outline" size="sm" class="ml-2" @click="refresh()"
        >Retry</Button
      >
    </div>

    <div
      v-else-if="records?.length === 0"
      class="py-12 text-center text-muted-foreground"
    >
      No medical records found. Try adjusting your search or create a new
      record.
    </div>

    <div v-else class="grid gap-4">
      <div
        v-for="r in records"
        :key="r.id"
        class="rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        <div
          class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div class="flex-1 space-y-2">
            <div class="flex items-center gap-3">
              <h3 class="font-heading text-base font-semibold text-foreground">
                {{ r.patient?.full_name || "Unknown Patient" }}
              </h3>
              <StatusBadge :status="r.status" />
            </div>
            <p v-if="r.sickness" class="text-sm font-medium text-foreground">
              {{ r.sickness }}
            </p>
            <p v-if="r.diagnosis" class="text-sm text-muted-foreground">
              <span class="font-medium">Diagnosis:</span> {{ r.diagnosis }}
            </p>
            <p v-if="r.treatment_plan" class="text-sm text-muted-foreground">
              <span class="font-medium">Treatment:</span> {{ r.treatment_plan }}
            </p>
          </div>
          <div class="flex flex-col items-end gap-2 text-right">
            <span class="text-xs text-muted-foreground">{{
              formatDate(r.created_at)
            }}</span>
            <span
              v-if="r.doctor?.full_name"
              class="text-xs text-muted-foreground"
              >{{ r.doctor.full_name }}</span
            >
            <div class="flex items-center gap-1 mt-2">
              <button
                class="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                @click="openEditModal(r)"
                title="Edit"
              >
                <Pencil class="h-4 w-4" />
              </button>
              <button
                class="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                type="button"
                @click="onDeleteRecord(r)"
                title="Delete"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <AddMedicalRecordModal
      v-model:open="isAddModalOpen"
      :patients="patients || []"
      :doctors="doctors || []"
      :clinicians="clinicians || []"
      :is-admin="isAdmin"
      :can-assign-doctors="isAdmin || isDoctor"
      :can-assign-nurses="isAdmin || isDoctor"
      :current-user-id="currentUserId"
      @submit="onAddRecord"
    />
    <EditMedicalRecordModal
      v-model:open="isEditModalOpen"
      :record="selectedRecord"
      :doctors="doctors || []"
      :clinicians="clinicians || []"
      :is-admin="isAdmin"
      :can-assign-doctors="isAdmin || isDoctor"
      :can-assign-nurses="isAdmin || isDoctor"
      :current-user-id="currentUserId"
      @submit="onEditRecord"
    />
  </div>
</template>
