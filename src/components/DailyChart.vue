<script setup>
/**
 * Barras por dia. SVG puro, sem biblioteca — são no máximo 90 barras e o CEF
 * não precisa carregar um runtime de gráfico para desenhar retângulos.
 *
 * `preserveAspectRatio` fica no padrão de propósito: com "none" o SVG estica e
 * a largura das barras deixa de bater com a posição do mouse.
 */
import { computed } from "vue";
import { theme } from "@stores/theme";
import { formatNumber } from "@utils/format";

const props = defineProps({
  rows: { type: Array, default: () => [] },
  field: { default: "Deliveries" },
  label: { default: "entregas" },
});

const max = computed(() =>
  props.rows.reduce((peak, row) => Math.max(peak, Number(row[props.field]) || 0), 0),
);

const bars = computed(() =>
  props.rows.map((row) => {
    const value = Number(row[props.field]) || 0;

    return {
      day: row.Day,
      value,
      // Barra de altura zero some; 2% deixa o dia sem movimento visível como
      // "existiu e deu zero", que é diferente de "não há dado".
      height: max.value > 0 ? Math.max(2, (value / max.value) * 100) : 2,
      short: String(row.Day || "").slice(8) + "/" + String(row.Day || "").slice(5, 7),
    };
  }),
);
</script>

<template>
  <div class="h-full flex flex-col gap-2">
    <div class="flex-1 min-h-0 flex items-end gap-1">
      <div
        v-for="bar in bars"
        :key="bar.day"
        v-tooltip="`${bar.short} · ${formatNumber(bar.value)} ${label}`"
        class="flex-1 min-w-0 h-full flex items-end"
      >
        <div
          :class="[
            'w-full rounded-t transition-all',
            theme.grayscale ? 'bg-white/40 hover:bg-white/60' : 'bg-main/50 hover:bg-main',
          ]"
          :style="{ height: `${bar.height}%` }"
        ></div>
      </div>
    </div>

    <div class="flex items-center justify-between text-[0.65rem] text-white/25 shrink-0">
      <span>{{ bars[0]?.short || "" }}</span>
      <span v-if="max > 0">pico {{ formatNumber(max) }}</span>
      <span>{{ bars[bars.length - 1]?.short || "" }}</span>
    </div>
  </div>
</template>
