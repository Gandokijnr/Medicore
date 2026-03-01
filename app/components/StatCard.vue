<script setup lang="ts">
 import type { Component } from 'vue'
 import { cn } from '~/lib/utils'

 type Variant = 'default' | 'primary' | 'success' | 'warning' | 'destructive'

 const props = withDefaults(
   defineProps<{
     title: string
     value: string | number
     change?: string
     changeType?: 'positive' | 'negative' | 'neutral'
     icon: Component
     variant?: Variant
   }>(),
   {
     changeType: 'neutral',
     variant: 'default'
   }
 )

 const variantStyles: Record<Variant, string> = {
   default: 'bg-card',
   primary: 'bg-primary/5',
   success: 'bg-success/5',
   warning: 'bg-warning/5',
   destructive: 'bg-destructive/5'
 }

 const iconVariantStyles: Record<Variant, string> = {
   default: 'bg-muted text-foreground',
   primary: 'bg-primary/10 text-primary',
   success: 'bg-success/10 text-success',
   warning: 'bg-warning/10 text-warning',
   destructive: 'bg-destructive/10 text-destructive'
 }
</script>

<template>
  <div :class="cn('rounded-xl border border-border p-5 shadow-sm transition-shadow hover:shadow-md', variantStyles[props.variant])">
    <div class="flex items-start justify-between">
      <div>
        <p class="text-sm font-medium text-muted-foreground">{{ props.title }}</p>
        <p class="mt-1 font-heading text-2xl font-bold text-foreground">{{ props.value }}</p>
        <p
          v-if="props.change"
          :class="cn(
            'mt-1 text-xs font-medium',
            props.changeType === 'positive' && 'text-success',
            props.changeType === 'negative' && 'text-destructive',
            props.changeType === 'neutral' && 'text-muted-foreground'
          )"
        >
          {{ props.change }}
        </p>
      </div>
      <div :class="cn('flex h-10 w-10 items-center justify-center rounded-lg', iconVariantStyles[props.variant])">
        <component :is="props.icon" class="h-5 w-5" />
      </div>
    </div>
  </div>
</template>
