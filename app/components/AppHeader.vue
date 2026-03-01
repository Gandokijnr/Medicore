<script setup lang="ts">
import { Search, Moon, Sun, Menu } from "lucide-vue-next";
import Input from "~/components/ui/Input.vue";
import Tooltip from "~/components/ui/Tooltip.vue";

const emit = defineEmits<{
  "toggle-sidebar": [];
}>();

const search = ref("");
const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === "dark");

function toggleTheme() {
  colorMode.preference = isDark.value ? "light" : "dark";
}
</script>

<template>
  <header
    class="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/80 px-4 sm:px-6 backdrop-blur-md"
  >
    <div class="flex items-center gap-3 w-full">
      <button
        class="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
        type="button"
        @click="emit('toggle-sidebar')"
      >
        <Menu class="h-5 w-5" />
      </button>

      <div class="relative w-full md:max-w-md">
        <Search
          class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          v-model="search"
          placeholder="Search patients, records, bills..."
          class="h-9 border-none bg-muted pl-10 focus-visible:ring-1"
        />
      </div>
    </div>

    <div class="flex items-center gap-3">
      <Tooltip>
        <button
          class="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          type="button"
          @click="toggleTheme"
        >
          <ClientOnly>
            <Sun v-if="isDark" class="h-5 w-5" />
            <Moon v-else class="h-5 w-5" />
          </ClientOnly>
        </button>
        <template #content>
          <ClientOnly>
            {{ isDark ? "Switch to light mode" : "Switch to dark mode" }}
          </ClientOnly>
        </template>
      </Tooltip>
      <NotificationPopover />
    </div>
  </header>
</template>
