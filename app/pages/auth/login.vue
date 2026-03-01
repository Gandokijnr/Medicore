<script setup lang="ts">
import Button from "~/components/ui/Button.vue";
import Input from "~/components/ui/Input.vue";

const auth = useAuthStore();
const { toast } = useToast();

const email = ref("");
const password = ref("");
const loading = ref(false);

async function onSubmit() {
  loading.value = true;
  try {
    await auth.signInWithPassword(email.value, password.value);
    await navigateTo("/dashboard");
  } catch (e: any) {
    toast.error(e?.message ?? "Login failed");
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen bg-background">
    <div class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h1 class="mb-1 font-heading text-xl font-semibold text-foreground">
          Sign in
        </h1>
        <p class="mb-6 text-sm text-muted-foreground">
          Access your hospital dashboard
        </p>

        <form class="flex flex-col gap-4" @submit.prevent="onSubmit">
          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium text-foreground" for="email">Email</label>
            <Input id="email" v-model="email" type="email" autocomplete="email" required />
          </div>

          <div class="flex flex-col gap-2">
            <label class="text-sm font-medium text-foreground" for="password">Password</label>
            <Input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
              required
            />
          </div>

          <Button class="w-full" type="submit" :disabled="loading">
            {{ loading ? "Signing in..." : "Sign in" }}
          </Button>
        </form>

        <div class="mt-4 text-sm text-muted-foreground">
          <NuxtLink class="text-primary underline-offset-4 hover:underline" to="/auth/register">
            Create an account
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
