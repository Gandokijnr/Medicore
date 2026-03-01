<script setup lang="ts">
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";

const auth = useAuthStore();
const { toast } = useToast();

const hospitalName = ref("");
const hospitalAddress = ref("");
const hospitalPhone = ref("");
const fullName = ref("");
const email = ref("");
const password = ref("");
const loading = ref(false);

async function onSubmit() {
  loading.value = true;
  try {
    await $fetch("/api/onboarding/register", {
      method: "POST",
      body: {
        hospital_name: hospitalName.value,
        address: hospitalAddress.value || null,
        phone: hospitalPhone.value || null,
        full_name: fullName.value,
        email: email.value,
        password: password.value,
      },
    });

    await auth.signInWithPassword(email.value, password.value);
    await navigateTo("/dashboard");
  } catch (e: any) {
    toast.error(e?.data?.statusMessage ?? e?.message ?? "Registration failed");
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen bg-background">
    <div
      class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6"
    >
      <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h1 class="mb-1 font-heading text-xl font-semibold text-foreground">
          Create account
        </h1>
        <p class="mb-6 text-sm text-muted-foreground">
          Register to access your hospital workspace
        </p>

        <form class="flex flex-col gap-4" @submit.prevent="onSubmit">
          <div class="flex flex-col gap-2">
            <label
              class="text-sm font-medium text-foreground"
              for="hospitalName"
            >
              Hospital name
            </label>
            <Input id="hospitalName" v-model="hospitalName" required />
          </div>

          <div class="flex flex-col gap-2">
            <label
              class="text-sm font-medium text-foreground"
              for="hospitalAddress"
            >
              Address
            </label>
            <Input id="hospitalAddress" v-model="hospitalAddress" />
          </div>

          <div class="flex flex-col gap-2">
            <label
              class="text-sm font-medium text-foreground"
              for="hospitalPhone"
            >
              Phone
            </label>
            <Input id="hospitalPhone" v-model="hospitalPhone" />
          </div>

          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium text-foreground" for="fullName"
              >Admin full name</label
            >
            <Input id="fullName" v-model="fullName" required />
          </div>

          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium text-foreground" for="email"
              >Email</label
            >
            <Input
              id="email"
              v-model="email"
              type="email"
              autocomplete="email"
              required
            />
          </div>

          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium text-foreground" for="password"
              >Password</label
            >
            <Input
              id="password"
              v-model="password"
              type="password"
              autocomplete="new-password"
              required
            />
          </div>

          <Button class="w-full" type="submit" :disabled="loading">
            {{ loading ? "Creating..." : "Create account" }}
          </Button>
        </form>

        <div class="mt-4 text-sm text-muted-foreground">
          <NuxtLink
            class="text-primary underline-offset-4 hover:underline"
            to="/auth/login"
          >
            Back to sign in
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
