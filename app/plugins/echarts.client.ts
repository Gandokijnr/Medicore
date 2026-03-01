import { defineNuxtPlugin } from "#app";
import { use } from "echarts/core";
import { LineChart, PieChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import VueECharts from "vue-echarts";

use([CanvasRenderer, LineChart, PieChart, GridComponent, TooltipComponent]);

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.component("VChart", VueECharts);
});
