<script setup>
/**
 * Navegação entre as telas do painel, no canto superior direito da seção — como
 * no helicrash e no crafting, onde as abas moram no cabeçalho da tela e não numa
 * faixa própria acima de tudo.
 */
import { admin } from "@stores/admin";
import { theme } from "@stores/theme";
import Pin from "@icons/Pin.vue";
import Stock from "@icons/Stock.vue";
import Delivery from "@icons/Delivery.vue";
import Chart from "@icons/Chart.vue";
import Play from "@icons/Play.vue";

const TABS = [
  { key: "services", label: "Serviços", icon: Pin },
  { key: "items", label: "Insumos", icon: Stock },
  { key: "coords", label: "Entregas", icon: Delivery },
  { key: "stats", label: "Métricas", icon: Chart },
  { key: "live", label: "Ao Vivo", icon: Play },
];
</script>

<template>
  <nav class="flex items-center gap-2 shrink-0">
    <button
      v-for="tab in TABS"
      :key="tab.key"
      type="button"
      :class="[
        'flex items-center gap-2 py-2.5 px-4 rounded-md text-sm font-bold transition-colors',
        admin.screen === tab.key
          ? theme.grayscale
            ? 'bg-white text-from'
            : 'bg-main text-mainText'
          : 'text-white/50 bg-white/5 hover:bg-white/10 hover:text-white',
      ]"
      @click="admin.screen = tab.key"
    >
      <component :is="tab.icon" class="size-4 min-w-4" />
      <span>{{ tab.label }}</span>
    </button>
  </nav>
</template>
