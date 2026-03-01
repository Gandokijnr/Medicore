<script setup lang="ts">
import { X } from "lucide-vue-next";
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";
import Dialog from "~/components/ui/Dialog.vue";

type UserRole = "admin" | "doctor" | "nurse" | "accountant";

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  submit: [
    data: {
      full_name: string;
      email: string;
      password: string;
      role: UserRole;
      phone: string | null;
    },
  ];
}>();

const fullName = ref("");
const email = ref("");
const password = ref("");
const role = ref<UserRole>("doctor");
const phone = ref("");

const isSubmitting = ref(false);
const error = ref<string | null>(null);

function resetForm() {
  fullName.value = "";
  email.value = "";
  password.value = "";
  role.value = "doctor";
  phone.value = "";
  error.value = null;
}

function onClose() {
  emit("update:open", false);
  resetForm();
}

async function onSubmit() {
  if (!fullName.value.trim()) {
    error.value = "Full name is required";
    return;
  }

  if (!email.value.trim()) {
    error.value = "Email is required";
    return;
  }

  if (!password.value.trim()) {
    error.value = "Password is required";
    return;
  }

  isSubmitting.value = true;
  error.value = null;

  try {
    emit("submit", {
      full_name: fullName.value.trim(),
      email: email.value.trim(),
      password: password.value,
      role: role.value,
      phone: phone.value.trim() || null,
    });
    onClose();
  } catch (e) {
    error.value = "Failed to invite staff";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Dialog
    :open="open"
    title="Invite Staff"
    description="Invite a staff member by email and assign their role."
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
          Full Name <span class="text-destructive">*</span>
        </label>
        <Input v-model="fullName" placeholder="Enter full name" required />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">
          Email <span class="text-destructive">*</span>
        </label>
        <Input
          v-model="email"
          type="email"
          placeholder="name@hospital.com"
          required
        />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">
          Password <span class="text-destructive">*</span>
        </label>
        <Input
          v-model="password"
          type="password"
          placeholder="Minimum 8 characters"
          required
        />
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Role</label>
        <select
          v-model="role"
          class="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="doctor">Doctor</option>
          <option value="nurse">Nurse</option>
          <option value="accountant">Accountant</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div class="space-y-2">
        <label class="text-sm font-medium text-foreground">Phone</label>
        <Input v-model="phone" type="tel" placeholder="+1 555-0000" />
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
        <Button
          type="submit"
          :disabled="
            isSubmitting ||
            !fullName.trim() ||
            !email.trim() ||
            !password.trim()
          "
        >
          {{ isSubmitting ? "Inviting..." : "Send Invite" }}
        </Button>
      </div>
    </form>
  </Dialog>
</template>
