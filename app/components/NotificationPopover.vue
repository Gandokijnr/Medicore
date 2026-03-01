<script setup lang="ts">
import { onClickOutside } from "@vueuse/core";
import {
  Bell,
  Check,
  CheckCheck,
  UserPlus,
  FileText,
  CreditCard,
  Wallet,
  UserCheck,
  Settings,
} from "lucide-vue-next";
import { cn } from "~/lib/utils";

type NotificationType =
  | "new_patient"
  | "new_medical_record"
  | "bill_created"
  | "payment_received"
  | "patient_discharged"
  | "system";

type Notification = {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  link: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

const isOpen = ref(false);
const popoverRef = ref<HTMLElement | null>(null);

const { data, pending, refresh } = useLazyFetch<{
  notifications: Notification[];
  unreadCount: number;
}>("/api/notifications", {
  query: { limit: 20 },
});

const notifications = computed(() => data.value?.notifications || []);
const unreadCount = computed(() => data.value?.unreadCount || 0);

// Close popover when clicking outside
onClickOutside(popoverRef, () => {
  isOpen.value = false;
});

// Refresh notifications every 30 seconds when component is mounted
let refreshInterval: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  refreshInterval = setInterval(() => {
    refresh();
  }, 30000);
});

onUnmounted(() => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
});

const typeIcons: Record<NotificationType, typeof UserPlus> = {
  new_patient: UserPlus,
  new_medical_record: FileText,
  bill_created: CreditCard,
  payment_received: Wallet,
  patient_discharged: UserCheck,
  system: Settings,
};

const typeColors: Record<NotificationType, string> = {
  new_patient: "bg-blue-500/10 text-blue-500",
  new_medical_record: "bg-purple-500/10 text-purple-500",
  bill_created: "bg-orange-500/10 text-orange-500",
  payment_received: "bg-green-500/10 text-green-500",
  patient_discharged: "bg-teal-500/10 text-teal-500",
  system: "bg-gray-500/10 text-gray-500",
};

function formatTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

async function markAsRead(notificationId: string) {
  try {
    await $fetch("/api/notifications", {
      method: "PATCH",
      body: { notificationId },
    });
    await refresh();
  } catch (e) {
    console.error("Failed to mark notification as read:", e);
  }
}

async function markAllAsRead() {
  try {
    await $fetch("/api/notifications", {
      method: "PATCH",
      body: { markAllRead: true },
    });
    await refresh();
  } catch (e) {
    console.error("Failed to mark all notifications as read:", e);
  }
}

function onNotificationClick(notification: Notification) {
  if (!notification.read) {
    markAsRead(notification.id);
  }
  if (notification.link) {
    navigateTo(notification.link);
    isOpen.value = false;
  }
}
</script>

<template>
  <div class="relative" ref="popoverRef">
    <button
      class="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      type="button"
      @click="isOpen = !isOpen"
    >
      <Bell class="h-5 w-5" />
      <span
        v-if="unreadCount > 0"
        class="absolute right-1.5 top-1.5 flex h-2 w-2 items-center justify-center"
      >
        <span
          class="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75"
        />
        <span
          class="relative inline-flex h-2 w-2 rounded-full bg-destructive"
        />
      </span>
    </button>

    <!-- Notification Popover -->
    <div
      v-if="isOpen"
      class="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-border bg-card shadow-lg md:w-96"
    >
      <div
        class="flex items-center justify-between border-b border-border px-4 py-3"
      >
        <h3 class="font-semibold text-foreground">Notifications</h3>
        <div class="flex items-center gap-1">
          <button
            v-if="unreadCount > 0"
            class="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            type="button"
            @click="markAllAsRead"
          >
            <CheckCheck class="h-3.5 w-3.5" />
            Mark all read
          </button>
          <button
            class="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            type="button"
            @click="refresh()"
          >
            <span class="sr-only">Refresh</span>
            <svg
              class="h-4 w-4"
              :class="{ 'animate-spin': pending }"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        </div>
      </div>

      <div class="max-h-96 overflow-y-auto">
        <div v-if="pending && !notifications.length" class="p-4 text-center">
          <div
            class="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent"
          />
          <p class="text-sm text-muted-foreground">Loading...</p>
        </div>

        <div
          v-else-if="notifications.length === 0"
          class="flex flex-col items-center justify-center p-8 text-center"
        >
          <Bell class="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p class="text-sm text-muted-foreground">No notifications yet</p>
          <p class="text-xs text-muted-foreground/70">
            We'll notify you when something important happens
          </p>
        </div>

        <div v-else>
          <button
            v-for="notification in notifications"
            :key="notification.id"
            class="group flex w-full items-start gap-3 border-b border-border p-3 text-left transition-colors last:border-0 hover:bg-muted/50"
            :class="{ 'bg-muted/30': !notification.read }"
            type="button"
            @click="onNotificationClick(notification)"
          >
            <div
              :class="
                cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                  typeColors[notification.type],
                )
              "
            >
              <component :is="typeIcons[notification.type]" class="h-4 w-4" />
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium text-foreground">
                {{ notification.title }}
              </p>
              <p class="line-clamp-2 text-xs text-muted-foreground">
                {{ notification.message }}
              </p>
              <p class="mt-1 text-[10px] text-muted-foreground/70">
                {{ formatTime(notification.created_at) }}
              </p>
            </div>
            <button
              v-if="!notification.read"
              class="shrink-0 rounded-md p-1.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground"
              type="button"
              @click.stop="markAsRead(notification.id)"
            >
              <Check class="h-3.5 w-3.5" />
            </button>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
