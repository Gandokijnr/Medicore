<script setup lang="ts">
const props = defineProps<{
  open: boolean;
  title?: string;
  description?: string;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  close: [];
}>();

function onClose() {
  emit("update:open", false);
  emit("close");
}

function onBackdropClick(e: MouseEvent) {
  if (e.target === e.currentTarget) {
    onClose();
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
        @click="onBackdropClick"
      >
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
          <div v-if="open" class="fixed inset-0" @click.stop>
            <div
              class="flex h-full w-full items-start justify-center overflow-y-auto p-2 sm:p-4 sm:items-center"
            >
              <div
                class="w-full sm:max-w-lg rounded-xl border border-border bg-card p-4 sm:p-6 shadow-lg max-h-[calc(100vh-2rem)] overflow-y-auto"
              >
                <div class="mb-4">
                  <h2
                    v-if="title"
                    class="font-heading text-lg font-semibold text-foreground"
                  >
                    {{ title }}
                  </h2>
                  <p
                    v-if="description"
                    class="mt-1 text-sm text-muted-foreground"
                  >
                    {{ description }}
                  </p>
                </div>

                <slot />
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
