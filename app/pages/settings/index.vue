<script setup lang="ts">
import { Building2, Save } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";

definePageMeta({ layout: "dashboard" });

type TenantSettings = {
  id: string;
  hospital_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
};

const {
  data: settings,
  pending,
  error,
  refresh,
} = useLazyFetch<TenantSettings>("/api/settings");

const hospitalName = ref("");
const email = ref("");
const phone = ref("");
const address = ref("");

watch(
  settings,
  (val) => {
    if (!val) return;
    hospitalName.value = val.hospital_name ?? "";
    email.value = val.email ?? "";
    phone.value = val.phone ?? "";
    address.value = val.address ?? "";
  },
  { immediate: true },
);

const isSaving = ref(false);

async function onSave() {
  isSaving.value = true;
  try {
    await $fetch("/api/settings", {
      method: "PATCH",
      body: {
        hospital_name: hospitalName.value.trim(),
        email: email.value.trim() || null,
        phone: phone.value.trim() || null,
        address: address.value.trim() || null,
      },
    });
    await refresh();
  } catch (e: any) {
    console.error("Failed to save settings:", e);
    alert(e?.message || "Failed to save settings");
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <div>
    <PageHeader title="Settings" description="Manage your hospital settings" />

    <div class="max-w-2xl space-y-8">
      <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div class="mb-5 flex items-center gap-3">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10"
          >
            <Building2 class="h-5 w-5 text-primary" />
          </div>
          <h2 class="font-heading text-lg font-semibold text-foreground">
            Hospital Information
          </h2>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground"
              >Hospital Name</label
            >
            <Input v-model="hospitalName" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">Email</label>
            <Input v-model="email" type="email" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">Phone</label>
            <Input v-model="phone" type="tel" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">Address</label>
            <Input v-model="address" />
          </div>
        </div>

        <div class="mt-5 flex justify-end">
          <Button
            class="gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/90"
            :disabled="isSaving || pending"
            @click="onSave"
          >
            <Save class="h-4 w-4" />
            {{ isSaving ? "Saving..." : "Save Changes" }}
          </Button>
        </div>
      </div>

      <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 class="mb-5 font-heading text-lg font-semibold text-foreground">
          Security
        </h2>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground"
              >Current Password</label
            >
            <Input type="password" placeholder="••••••••" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground"
              >New Password</label
            >
            <Input type="password" placeholder="••••••••" />
          </div>
        </div>

        <div class="mt-5 flex justify-end">
          <Button variant="outline">Update Password</Button>
        </div>
      </div>
    </div>
  </div>
</template>
