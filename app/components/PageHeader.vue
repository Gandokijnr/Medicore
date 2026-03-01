<script setup lang="ts">
 defineProps<{ title: string; description?: string }>()
</script>

<template>
  <div class="mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 class="font-heading text-2xl font-bold text-foreground">{{ title }}</h1>
      <p v-if="description" class="mt-1 text-sm text-muted-foreground">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="mt-3 flex items-center gap-2 sm:mt-0">
      <slot name="actions" />
    </div>
  </div>
</template>
