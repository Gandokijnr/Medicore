<script setup lang="ts">
const isMobileSidebarOpen = ref(false);

function closeMobileSidebar() {
  isMobileSidebarOpen.value = false;
}

function toggleMobileSidebar() {
  isMobileSidebarOpen.value = !isMobileSidebarOpen.value;
}
</script>

<template>
  <div class="min-h-screen bg-background">
    <div class="hidden md:block">
      <AppSidebar />
    </div>

    <div
      v-if="isMobileSidebarOpen"
      class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
      @click="closeMobileSidebar"
    />

    <div
      class="fixed left-0 top-0 z-50 h-screen w-[260px] transition-transform duration-300 md:hidden"
      :class="isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'"
    >
      <AppSidebar />
    </div>

    <div class="transition-all duration-300 md:ml-[260px]">
      <AppHeader @toggle-sidebar="toggleMobileSidebar" />
      <main class="p-4 sm:p-6">
        <slot />
      </main>
    </div>
  </div>
</template>
