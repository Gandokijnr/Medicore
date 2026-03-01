<script setup lang="ts">
 import {
   TooltipArrow,
   TooltipContent,
   TooltipPortal,
   TooltipProvider,
   TooltipRoot,
   TooltipTrigger
 } from 'radix-vue'
 import { cn } from '~/lib/utils'

 const props = withDefaults(
   defineProps<{
     sideOffset?: number
     contentClass?: string
   }>(),
   {
     sideOffset: 4
   }
 )
</script>

<template>
  <TooltipProvider>
    <TooltipRoot>
      <TooltipTrigger as-child>
        <slot />
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent
          :side-offset="props.sideOffset"
          :class="cn(
            'z-50 overflow-hidden rounded-md border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-md',
            'data-[state=delayed-open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=delayed-open]:fade-in-0',
            'data-[state=closed]:zoom-out-95 data-[state=delayed-open]:zoom-in-95',
            'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
            props.contentClass
          )"
        >
          <slot name="content" />
          <TooltipArrow class="fill-border" />
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>
