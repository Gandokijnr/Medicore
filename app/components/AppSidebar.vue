<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { useRoute } from "vue-router";
import {
  LayoutDashboard,
  Users,
  FileText,
  CreditCard,
  UserCog,
  Settings,
  ChevronLeft,
  ChevronRight,
  Activity,
  LogOut,
  Building2,
} from "lucide-vue-next";
import { cn } from "~/lib/utils";
import { useAuthStore } from "~/stores/auth";

type NavItem = {
  to: string;
  icon: any;
  label: string;
  roles?: Array<"admin" | "doctor" | "nurse" | "accountant">;
};

const navItems: NavItem[] = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/patients", icon: Users, label: "Patients" },
  { to: "/patients/records", icon: FileText, label: "Medical Records" },
  { to: "/billing", icon: CreditCard, label: "Billing" },
  {
    to: "/dashboard/subscription",
    icon: CreditCard,
    label: "Subscription",
    roles: ["admin", "doctor"],
  },
  { to: "/doctors", icon: UserCog, label: "Doctors" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

const collapsed = ref(false);
const route = useRoute();
const auth = useAuthStore();

const hydrated = ref(false);

const { $supabase } = useNuxtApp();
onMounted(async () => {
  hydrated.value = true;
  await auth.init($supabase);
});

const hospitalName = computed(() => auth.tenant?.hospital_name ?? "Hospital");

const userFullName = computed(
  () => auth.profile?.full_name ?? auth.userEmail ?? "User",
);

const userRole = computed(() => auth.profile?.role ?? "");

const visibleNavItems = computed(() => {
  const role = userRole.value as NavItem["roles"] extends (infer R)[]
    ? R
    : never;
  return navItems.filter((item) => {
    if (!item.roles) return true;
    return item.roles.includes(role as any);
  });
});

const userInitials = computed(() => {
  const name = (auth.profile?.full_name ?? "").trim();
  if (!name) {
    const email = (auth.userEmail ?? "").trim();
    return email ? email.slice(0, 2).toUpperCase() : "U";
  }

  const parts = name.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "U";
});

async function onSignOut() {
  await auth.signOut();
  await navigateTo("/auth/login");
}

function isActive(to: string) {
  if (to === "/") return route.path === "/";
  // Exact match or direct child path
  if (route.path === to) return true;
  if (route.path.startsWith(to + "/")) {
    // Don't mark parent active if a more specific nav item matches
    const hasMoreSpecificMatch = navItems.some(
      (item) =>
        item.to !== to &&
        item.to.startsWith(to + "/") &&
        route.path.startsWith(item.to),
    );
    return !hasMoreSpecificMatch;
  }
  return false;
}

const asideClass = computed(() =>
  cn(
    "fixed left-0 top-0 z-40 flex h-screen flex-col bg-sidebar text-sidebar-foreground transition-all duration-300",
    collapsed.value ? "w-[72px]" : "w-[260px]",
  ),
);
</script>

<template>
  <aside :class="asideClass">
    <div
      class="flex h-16 items-center gap-3 border-b border-sidebar-border px-4"
    >
      <div
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary"
      >
        <Activity class="h-5 w-5 text-sidebar-primary-foreground" />
      </div>
      <div v-if="!collapsed" class="flex flex-col overflow-hidden">
        <span
          class="font-heading text-sm font-bold text-sidebar-primary-foreground"
          >MediCore</span
        >
        <span class="text-[10px] text-sidebar-foreground/60"
          >Hospital / Clinic Management</span
        >
      </div>
    </div>

    <div
      v-if="!collapsed && hydrated"
      class="mx-3 mt-4 flex items-center gap-2 rounded-lg bg-sidebar-accent px-3 py-2"
    >
      <Building2 class="h-4 w-4 shrink-0 text-sidebar-primary" />
      <span
        class="truncate text-xs font-medium text-sidebar-accent-foreground"
        >{{ hospitalName }}</span
      >
    </div>

    <nav class="mt-4 flex flex-1 flex-col gap-1 px-3">
      <NuxtLink
        v-for="item in visibleNavItems"
        :key="item.to"
        :to="item.to"
        :class="
          cn(
            'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
            isActive(item.to)
              ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-md'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          )
        "
      >
        <component
          :is="item.icon"
          :class="cn('h-5 w-5 shrink-0', isActive(item.to) && 'drop-shadow-sm')"
        />
        <span v-if="!collapsed">{{ item.label }}</span>
      </NuxtLink>
    </nav>

    <div class="border-t border-sidebar-border p-3">
      <div
        v-if="!collapsed && hydrated"
        class="mb-2 flex items-center gap-3 rounded-lg px-3 py-2"
      >
        <div
          class="flex h-8 w-8 items-center justify-center rounded-full bg-sidebar-accent text-xs font-bold text-sidebar-accent-foreground"
        >
          {{ userInitials }}
        </div>
        <div class="flex flex-col overflow-hidden">
          <span
            class="truncate text-sm font-medium text-sidebar-accent-foreground"
            >{{ userFullName }}</span
          >
          <span class="text-[10px] text-sidebar-foreground/60">{{
            userRole
          }}</span>
        </div>
      </div>
      <button
        class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        type="button"
        @click="onSignOut"
      >
        <LogOut class="h-4 w-4 shrink-0" />
        <span v-if="!collapsed">Sign out</span>
      </button>
    </div>

    <button
      class="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted"
      type="button"
      @click="collapsed = !collapsed"
    >
      <ChevronRight v-if="collapsed" class="h-3 w-3" />
      <ChevronLeft v-else class="h-3 w-3" />
    </button>
  </aside>
</template>
