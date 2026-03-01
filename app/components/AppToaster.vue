<script setup lang="ts">
 import { Toaster } from 'vue-sonner'

 const colorMode = useColorMode()

 const theme = computed(() => {
   if (colorMode.preference === 'system') return 'system'
   return colorMode.value
 })
</script>

<template>
  <Toaster
    :theme="theme as any"
    class="toaster group"
    :toast-options="{
      classNames: {
        toast:
          'group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
        description: 'group-[.toast]:text-muted-foreground',
        actionButton: 'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground',
        cancelButton: 'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground'
      }
    }"
  />
</template>
