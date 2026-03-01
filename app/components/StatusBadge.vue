<script setup lang="ts">
 import { cn } from '~/lib/utils'

 type StatusType = 'admitted' | 'discharged' | 'recovered' | 'ongoing' | 'paid' | 'partial' | 'unpaid' | 'active' | 'inactive'

 const statusConfig: Record<StatusType, { label: string; className: string }> = {
   admitted: { label: 'Admitted', className: 'bg-info/10 text-info' },
   discharged: { label: 'Discharged', className: 'bg-muted text-muted-foreground' },
   recovered: { label: 'Recovered', className: 'bg-success/10 text-success' },
   ongoing: { label: 'Ongoing', className: 'bg-warning/10 text-warning' },
   paid: { label: 'Paid', className: 'bg-success/10 text-success' },
   partial: { label: 'Partial', className: 'bg-warning/10 text-warning' },
   unpaid: { label: 'Unpaid', className: 'bg-destructive/10 text-destructive' },
   active: { label: 'Active', className: 'bg-success/10 text-success' },
   inactive: { label: 'Inactive', className: 'bg-muted text-muted-foreground' }
 }

 const props = defineProps<{ status: StatusType }>()

 const config = computed(() => statusConfig[props.status])
</script>

<template>
  <span :class="cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', config.className)">
    {{ config.label }}
  </span>
</template>
