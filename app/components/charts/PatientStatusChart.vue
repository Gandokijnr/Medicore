<script setup lang="ts">
import type { ECBasicOption } from "echarts/types/dist/shared";

const props = defineProps<{
  data: Array<{ name: string; value: number; color: string }>;
}>();

const option = computed<ECBasicOption>(() => {
  return {
    tooltip: { trigger: "item" },
    series: [
      {
        type: "pie",
        radius: ["55%", "80%"],
        avoidLabelOverlap: true,
        label: { show: false },
        data: props.data.map((d) => ({
          name: d.name,
          value: d.value,
          itemStyle: { color: d.color },
        })),
      },
    ],
  };
});
</script>

<template>
  <ClientOnly>
    <VChart :option="option" style="height: 200px; width: 100%" autoresize />
  </ClientOnly>
</template>
