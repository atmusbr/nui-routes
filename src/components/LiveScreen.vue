<script setup>
/**
 * Quem está em rota agora. Vem direto da memória do servidor, sem SQL — é
 * estado de runtime, não histórico.
 *
 * A recarga só corre com esta aba aberta: consultar a cada 10s enquanto o admin
 * está mexendo em preços é trabalho jogado fora.
 */
import { computed, ref, onMounted, onUnmounted } from "vue";
import { admin, asArray } from "@stores/admin";
import { theme } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import { formatNumber } from "@utils/format";
import SidebarHeader from "./SidebarHeader.vue";
import ScreenTabs from "./ScreenTabs.vue";
import Empty from "./Empty.vue";
import SettingsDialog from "./SettingsDialog.vue";
import Delivery from "@icons/Delivery.vue";
import Duration from "@icons/Duration.vue";
import Wallet from "@icons/Wallet.vue";
import Stock from "@icons/Stock.vue";

const rows = ref([]);
const serviceId = ref(null);
const showSettings = ref(false);
let timer = null;

const selected = computed(() => admin.services.find((s) => s.Id === serviceId.value));

const filtered = computed(() => {
  if (serviceId.value === null) return rows.value;

  return rows.value.filter((row) => row.Service === selected.value?.Name);
});

/** Quantos estão em rota por serviço, para o contador da coluna esquerda. */
const countOf = (service) => rows.value.filter((row) => row.Service === service.Name).length;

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
  <div class="size-full flex items-stretch gap-10">
    <div class="w-80 min-w-80 flex flex-col gap-4">
      <SidebarHeader @settings="showSettings = true" />

      <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
        <div class="space-y-2">
          <button
            type="button"
            :class="[
              'w-full flex items-center gap-3 py-3 px-4 rounded-md text-left ring-1 transition',
              serviceId === null
                ? theme.grayscale
                  ? 'bg-white text-from'
                  : 'bg-main text-mainText'
                : 'bg-white/5 ring-white/10 hover:bg-white/10',
            ]"
            :disabled="serviceId === null"
            @click="serviceId = null"
          >
            <span class="min-w-0 flex-1 flex flex-col gap-0.5">
              <p class="truncate">Todos os serviços</p>
              <p class="text-xs opacity-50">{{ rows.length }} em rota</p>
            </span>
          </button>

          <button
            v-for="service in admin.services"
            :key="service.Id"
            type="button"
            :class="[
              'w-full flex items-center gap-3 py-3 px-4 rounded-md text-left ring-1 transition',
              serviceId === service.Id
                ? theme.grayscale
                  ? 'bg-white text-from'
                  : 'bg-main text-mainText'
                : 'bg-white/5 ring-white/10 hover:bg-white/10',
            ]"
            :disabled="serviceId === service.Id"
            @click="serviceId = service.Id"
          >
            <span class="min-w-0 flex-1 flex flex-col gap-0.5">
              <p class="truncate">{{ service.Label || service.Name }}</p>
              <p class="text-xs opacity-50">{{ countOf(service) }} em rota</p>
            </span>
            <span
              :class="[
                'size-2 min-w-2 rounded-full',
                countOf(service) > 0 ? 'bg-emerald-400' : 'bg-white/20',
              ]"
            />
          </button>
        </div>
      </div>
    </div>

    <section class="flex-1 flex flex-col gap-4 overflow-hidden">
      <div class="flex items-start justify-between gap-4 shrink-0">
        <div class="space-y-1 min-w-0">
          <span
            :class="[
              'text-xs uppercase tracking-widest font-bold',
              theme.grayscale ? 'text-white/40' : 'text-main',
            ]"
          >
            AO VIVO · ATUALIZA A CADA 10S
          </span>
          <h2 class="text-2xl font-semibold truncate">
            {{ selected ? selected.Label || selected.Name : "Todos os serviços" }}
          </h2>
          <p class="text-white/40 text-sm">
            Quem está coletando agora, há quanto tempo e o quanto já rendeu.
          </p>
        </div>

        <ScreenTabs />
      </div>

      <div
        class="flex items-center gap-4 pb-2 text-xs uppercase tracking-widest font-bold text-white/40 shrink-0"
      >
        <span class="flex-1">Coletor</span>
        <span class="w-36">Serviço</span>
        <span class="w-24 text-right">Tempo</span>
        <span class="w-24 text-right">Entregas</span>
        <span class="w-28 text-right">Valor</span>
        <span class="w-24 text-right">Insumos</span>
      </div>

      <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
        <Empty v-if="filtered.length === 0" text="Ninguém está em rota neste momento." />

        <div v-else class="space-y-1">
          <div
            v-for="row in filtered"
            :key="row.Passport"
            class="flex items-center gap-4 py-3 px-4 rounded-md bg-white/5 ring-1 ring-white/10 text-sm"
          >
            <span class="flex-1 min-w-0">
              <p class="truncate font-semibold">{{ row.Name }}</p>
              <p class="text-xs text-white/40">#{{ row.Passport }}</p>
            </span>
            <span class="w-36 truncate text-white/60">{{ row.Label || row.Service }}</span>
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
      </div>
    </section>

    <SettingsDialog :show="showSettings" @close="showSettings = false" />
  </div>
</template>
