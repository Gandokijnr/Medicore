<script setup lang="ts">
import type { ECBasicOption } from "echarts/types/dist/shared";

const props = defineProps<{
  data: Array<{ month: string; revenue: number }>;
}>();

const option = computed<ECBasicOption>(() => {
  const months = props.data.map((d) => d.month);
  const revenue = props.data.map((d) => d.revenue);

  return {
    grid: { left: 40, right: 20, top: 20, bottom: 30 },
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: months,
      axisLine: { lineStyle: { color: "hsl(var(--border))" } },
      axisLabel: { color: "hsl(var(--muted-foreground))" },
    },
    yAxis: {
      type: "value",
      axisLine: { show: false },
      splitLine: { lineStyle: { color: "hsl(var(--border))" } },
      axisLabel: { color: "hsl(var(--muted-foreground))" },
    },
    series: [
      {
        type: "line",
        data: revenue,
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: "hsl(174, 55%, 42%)" },
        areaStyle: { color: "rgba(48, 196, 170, 0.18)" },
      },
    ],
  };
});
</script>

<template>
  <ClientOnly>
    <VChart :option="option" style="height: 280px; width: 100%" autoresize />
  </ClientOnly>
</template>
