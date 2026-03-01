<script setup lang="ts">
 import { computed } from 'vue'
 import { cn } from '~/lib/utils'

 const props = defineProps<{
   modelValue?: string
   type?: string
   placeholder?: string
   class?: string
 }>()

 const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

 const classes = computed(() =>
   cn(
     'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
     props.class
   )
 )
</script>

<template>
  <input
    :type="props.type"
    :placeholder="props.placeholder"
    :class="classes"
    :value="props.modelValue"
    @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
  />
</template>
