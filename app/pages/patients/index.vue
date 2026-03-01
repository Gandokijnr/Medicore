<script setup lang="ts">
import { Plus, Search, Filter, Pencil, Trash2 } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import AddPatientModal from "~/components/AddPatientModal.vue";
import EditPatientModal from "~/components/EditPatientModal.vue";

definePageMeta({ layout: "dashboard" });

type PatientStatus = "admitted" | "discharged" | "recovered";

interface PatientWithDoctor {
  id: string;
  tenant_id: string;
  full_name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  status: PatientStatus;
  created_at: string;
  doctor_name?: string | null;
}

const query = ref("");
const statusFilter = ref<string>("");

const {
  data: patients,
  pending,
  error,
  refresh,
} = useLazyFetch<PatientWithDoctor[]>("/api/patients", {
  query: computed(() => ({
    search: query.value || undefined,
    status: statusFilter.value || undefined,
  })),
  watch: [query, statusFilter],
});

const isAddModalOpen = ref(false);
const isEditModalOpen = ref(false);
const selectedPatient = ref<PatientWithDoctor | null>(null);

async function onAddPatient(data: {
  full_name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  status: "admitted" | "discharged" | "recovered";
}) {
  try {
    await $fetch("/api/patients", {
      method: "POST",
      body: data,
    });
    await refresh();
    isAddModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to add patient:", e);
    alert(e?.message || "Failed to add patient");
  }
}

function openEditModal(patient: PatientWithDoctor) {
  selectedPatient.value = patient;
  isEditModalOpen.value = true;
}

async function onEditPatient(data: {
  id: string;
  full_name: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  status: "admitted" | "discharged" | "recovered";
}) {
  try {
    await $fetch(`/api/patients/${data.id}`, {
      method: "PATCH",
      body: data,
    });
    await refresh();
    isEditModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to update patient:", e);
    alert(e?.message || "Failed to update patient");
  }
}

async function onDeletePatient(patient: PatientWithDoctor) {
  if (!confirm(`Are you sure you want to delete ${patient.full_name}?`)) {
    return;
  }
  try {
    await $fetch(`/api/patients/${patient.id}`, {
      method: "DELETE",
    });
    await refresh();
  } catch (e: any) {
    console.error("Failed to delete patient:", e);
    alert(e?.message || "Failed to delete patient");
  }
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}
</script>

<template>
  <div>
    <PageHeader
      title="Patients"
      description="Manage and view all patient records"
    >
      <template #actions>
        <Button
          class="gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/90"
          :disabled="pending"
          @click="isAddModalOpen = true"
        >
          <Plus class="h-4 w-4" />
          Add Patient
        </Button>
      </template>
    </PageHeader>

    <div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div class="relative flex-1">
        <Search
          class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input v-model="query" placeholder="Search patients..." class="pl-10" />
      </div>
      <Button variant="outline" class="gap-2">
        <Filter class="h-4 w-4" />
        Filters
      </Button>
    </div>

    <div v-if="pending" class="py-12 text-center text-muted-foreground">
      <div
        class="mb-2 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent mx-auto"
      />
      Loading patients...
    </div>

    <div
      v-else-if="error"
      class="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive"
    >
      Failed to load patients: {{ error.message }}
      <Button variant="outline" size="sm" class="ml-2" @click="refresh()"
        >Retry</Button
      >
    </div>

    <div
      v-else-if="patients?.length === 0"
      class="py-12 text-center text-muted-foreground"
    >
      No patients found. Try adjusting your search.
    </div>

    <div v-else class="rounded-xl border border-border bg-card shadow-sm">
      <div class="divide-y divide-border md:hidden">
        <div v-for="p in patients" :key="p.id" class="p-4">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold text-foreground truncate">
                {{ p.full_name }}
              </div>
              <div class="mt-1 text-xs text-muted-foreground">
                {{ p.age ?? "-" }} · {{ p.gender ?? "-" }}
              </div>
              <div class="mt-1 text-xs text-muted-foreground">
                {{ p.phone ?? "-" }}
              </div>
              <div class="mt-1 text-xs text-muted-foreground">
                Doctor: {{ p.doctor_name ?? "Unassigned" }}
              </div>
              <div class="mt-2 flex items-center gap-2">
                <StatusBadge :status="p.status" />
                <span class="text-xs text-muted-foreground">
                  {{ formatDate(p.created_at) }}
                </span>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <button
                class="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                @click="openEditModal(p)"
                title="Edit"
              >
                <Pencil class="h-4 w-4" />
              </button>
              <button
                class="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                type="button"
                @click="onDeletePatient(p)"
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
                Patient
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Age/Gender
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Phone
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Doctor
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Status
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              >
                Admitted
              </th>
              <th
                class="px-3 sm:px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap"
              />
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr
              v-for="p in patients"
              :key="p.id"
              class="transition-colors hover:bg-muted/30"
            >
              <td class="px-3 sm:px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <div
                    class="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 font-heading text-xs font-bold text-primary"
                  >
                    {{ getInitials(p.full_name) }}
                  </div>
                  <span class="text-sm font-medium text-foreground">{{
                    p.full_name
                  }}</span>
                </div>
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap"
              >
                {{ p.age ?? "-" }} · {{ p.gender ?? "-" }}
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap"
              >
                {{ p.phone ?? "-" }}
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap"
              >
                {{ p.doctor_name ?? "Unassigned" }}
              </td>
              <td class="px-3 sm:px-5 py-3.5">
                <StatusBadge :status="p.status" />
              </td>
              <td
                class="px-3 sm:px-5 py-3.5 text-sm text-muted-foreground whitespace-nowrap"
              >
                {{ formatDate(p.created_at) }}
              </td>
              <td class="px-3 sm:px-5 py-3.5 text-right whitespace-nowrap">
                <div class="flex items-center justify-end gap-1">
                  <button
                    class="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    type="button"
                    @click="openEditModal(p)"
                    title="Edit"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    class="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    type="button"
                    @click="onDeletePatient(p)"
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

      <div
        class="flex items-center justify-between border-t border-border px-3 sm:px-5 py-3"
      >
        <span class="text-sm text-muted-foreground">
          Showing {{ patients?.length }} patient{{
            patients?.length === 1 ? "" : "s"
          }}
        </span>
        <div class="flex gap-1">
          <Button variant="outline" size="sm" disabled>Previous</Button>
          <Button variant="outline" size="sm">Next</Button>
        </div>
      </div>
    </div>
    <AddPatientModal v-model:open="isAddModalOpen" @submit="onAddPatient" />
    <EditPatientModal
      v-model:open="isEditModalOpen"
      :patient="selectedPatient"
      @submit="onEditPatient"
    />
  </div>
</template>
