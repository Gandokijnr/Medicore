<script setup lang="ts">
import { Plus, Search, Mail, Phone } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import InviteStaffModal from "~/components/InviteStaffModal.vue";

definePageMeta({ layout: "dashboard" });

const query = ref("");

type DoctorApiResponseItem = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  phone: string | null;
};

const {
  data: doctors,
  pending,
  error,
} = useLazyFetch<DoctorApiResponseItem[]>("/api/doctors");

type StaffCard = {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  status: "active" | "inactive";
  department: string;
};

const isInviteModalOpen = ref(false);

async function onInviteStaff(data: {
  full_name: string;
  email: string;
  password: string;
  role: "admin" | "doctor" | "nurse" | "accountant";
  phone: string | null;
}) {
  try {
    await $fetch("/api/staff", {
      method: "POST",
      body: data,
    });
    await refreshNuxtData("/api/doctors");
    isInviteModalOpen.value = false;
  } catch (e: any) {
    console.error("Failed to invite staff:", e);
    alert(e?.message || "Failed to invite staff");
  }
}

const staff = computed(() => {
  const search = query.value.trim().toLowerCase();
  const list: StaffCard[] = (doctors.value || []).map((d) => {
    const roleLabel = d.role
      ? d.role.charAt(0).toUpperCase() + d.role.slice(1)
      : "Doctor";

    return {
      id: d.id,
      name: d.full_name,
      role: roleLabel,
      email: d.email,
      phone: d.phone || "",
      status: "active",
      department: "",
    };
  });

  if (!search) return list;

  return list.filter((s) => {
    return (
      s.name.toLowerCase().includes(search) ||
      s.email.toLowerCase().includes(search) ||
      s.role.toLowerCase().includes(search)
    );
  });
});

const roleBadgeClass: Record<string, string> = {
  Admin: "bg-primary/10 text-primary",
  Doctor: "bg-info/10 text-info",
  Nurse: "bg-success/10 text-success",
  Accountant: "bg-warning/10 text-warning",
};
</script>

<template>
  <div>
    <PageHeader title="Doctors" description="Manage hospital staff and roles">
      <template #actions>
        <Button
          class="gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/90"
          @click="isInviteModalOpen = true"
        >
          <Plus class="h-4 w-4" />
          Invite Staff
        </Button>
      </template>
    </PageHeader>

    <InviteStaffModal
      v-model:open="isInviteModalOpen"
      @submit="onInviteStaff"
    />

    <div class="mb-6 relative max-w-md">
      <Search
        class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input v-model="query" placeholder="Search staff..." class="pl-10" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div
        v-for="s in staff"
        :key="s.id"
        class="rounded-xl border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        <div class="flex items-start justify-between">
          <div class="flex items-center gap-3">
            <div
              class="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 font-heading text-sm font-bold text-primary"
            >
              {{
                s.name
                  .split(" ")
                  .slice(-2)
                  .map((n) => n[0])
                  .join("")
              }}
            </div>
            <div>
              <p class="text-sm font-semibold text-foreground">{{ s.name }}</p>
              <p class="text-xs text-muted-foreground">{{ s.department }}</p>
            </div>
          </div>
          <StatusBadge :status="s.status" />
        </div>

        <div class="mt-4 space-y-2">
          <span
            :class="`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleBadgeClass[s.role]}`"
          >
            {{ s.role }}
          </span>
          <div class="flex items-center gap-2 text-xs text-muted-foreground">
            <Mail class="h-3 w-3" />
            {{ s.email }}
          </div>
          <div class="flex items-center gap-2 text-xs text-muted-foreground">
            <Phone class="h-3 w-3" />
            {{ s.phone }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
