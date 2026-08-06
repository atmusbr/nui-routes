<script setup>
/**
 * Quem está em rota agora. Vem direto da memória do servidor, sem SQL — é
 * estado de runtime, não histórico.
 *
 * A recarga só corre com esta aba aberta: consultar a cada 10s enquanto o admin
 * está mexendo em preços é trabalho jogado fora.
 */
import { ref, onMounted, onUnmounted } from "vue";
import { admin, asArray } from "@stores/admin";
import { theme } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import { formatNumber } from "@utils/format";
import Container from "./Container.vue";
import Empty from "./Empty.vue";
import PlayersLine from "@icons/PlayersLine.vue";
import Delivery from "@icons/Delivery.vue";
import Duration from "@icons/Duration.vue";
import Wallet from "@icons/Wallet.vue";
import Stock from "@icons/Stock.vue";

const rows = ref([]);
let timer = null;

function duration(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(total / 60);

  if (minutes < 60) return `${minutes}min`;

  return `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
}

async function load() {
  rows.value = asArray(await fetchNui("Live", {}));
}

onMounted(() => {
  load();
  timer = setInterval(() => {
    if (admin.isOpen && admin.screen === "live") load();
  }, 10000);
});

onUnmounted(() => clearInterval(timer));
</script>

<template>
  <Container class="h-full flex flex-col">
    <div class="flex items-center gap-3 py-4 px-6 border-b border-white/5 shrink-0">
      <PlayersLine
        :class="['size-4 min-w-4', theme.grayscale ? 'text-white/60' : 'text-main']"
      />
      <p class="flex-1 font-bold">Em rota agora</p>
      <p class="text-xs text-white/30">Atualiza a cada 10 segundos</p>
    </div>

    <div
      class="flex items-center gap-4 py-2 px-6 text-xs uppercase tracking-widest font-bold text-white/40 border-b border-white/5 shrink-0"
    >
      <span class="flex-1">Coletor</span>
      <span class="w-40">Serviço</span>
      <span class="w-24 text-right">Tempo</span>
      <span class="w-24 text-right">Entregas</span>
      <span class="w-28 text-right">Valor</span>
      <span class="w-24 text-right">Insumos</span>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
      <Empty v-if="rows.length === 0" text="Ninguém está em rota neste momento." />

      <div
        v-for="row in rows"
        :key="row.Passport"
        class="flex items-center gap-4 py-3 px-6 border-b border-white/5 last:border-0 text-sm"
      >
        <span class="flex-1 min-w-0">
          <span class="block truncate">{{ row.Name }}</span>
          <span class="block text-xs text-white/25">{{ row.Passport }}</span>
        </span>
        <span class="w-40 truncate text-white/60">{{ row.Label || row.Service }}</span>
        <span class="w-24 text-right text-white/50 flex items-center justify-end gap-1.5">
          <Duration class="size-3.5 min-w-3.5" />{{ duration(row.Seconds) }}
        </span>
        <span class="w-24 text-right text-white/50 flex items-center justify-end gap-1.5">
          <Delivery class="size-3.5 min-w-3.5" />{{ formatNumber(row.Deliveries) }}
        </span>
        <span class="w-28 text-right text-white/50 flex items-center justify-end gap-1.5">
          <Wallet class="size-3.5 min-w-3.5" />{{ formatNumber(row.Value) }}
        </span>
        <span
          v-tooltip="`Pagou ${formatNumber(row.Cost)} pelos insumos`"
          class="w-24 text-right text-white/50 flex items-center justify-end gap-1.5"
        >
          <Stock class="size-3.5 min-w-3.5" />{{ row.Items }}
        </span>
      </div>
    </div>
  </Container>
</template>
