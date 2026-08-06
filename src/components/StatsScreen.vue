<script setup>
/**
 * Métricas. Antes desta entrega nada era medido: cada entrega virava um embed no
 * Discord e sumia.
 *
 * Duas fontes com alcances diferentes: os totais e o gráfico vêm do agregado
 * diário, que é permanente; coletores e últimas entregas vêm do histórico bruto,
 * que é purgado. As seções que dependem do bruto dizem isso — mostrar "top
 * coletores dos últimos 90 dias" com 7 dias de dado seria mentira.
 *
 * A coluna esquerda filtra por serviço, no lugar de um dropdown solto: mantém a
 * mesma estrutura das outras telas e deixa o recorte sempre visível.
 */
import { computed, ref, onMounted } from "vue";
import { admin, asArray } from "@stores/admin";
import { theme, getItemName, getItemImage } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import { formatNumber, formatRelative } from "@utils/format";
import SidebarHeader from "./SidebarHeader.vue";
import ScreenTabs from "./ScreenTabs.vue";
import DailyChart from "./DailyChart.vue";
import Empty from "./Empty.vue";
import SettingsDialog from "./SettingsDialog.vue";
import Delivery from "@icons/Delivery.vue";
import Stock from "@icons/Stock.vue";
import Wallet from "@icons/Wallet.vue";
import PlayersLine from "@icons/PlayersLine.vue";
import Duration from "@icons/Duration.vue";
import Info from "@icons/Info.vue";

const PERIODS = [
  { days: 7, label: "7 dias" },
  { days: 30, label: "30 dias" },
  { days: 90, label: "90 dias" },
];

const days = ref(7);
const serviceId = ref(null);
const data = ref(null);
const loading = ref(false);
const showSettings = ref(false);

const totals = computed(() => data.value?.Totals || {});

// Listas vazias voltam do Lua como `{}` — truthy, então `|| []` não salvaria o
// .reduce do gráfico nem o v-for. Todas as listas passam por aqui.
const daily = computed(() => asArray(data.value?.Daily));
const byService = computed(() => asArray(data.value?.Services));
const topItems = computed(() => asArray(data.value?.Items));
const topPlayers = computed(() => asArray(data.value?.Players));
const recent = computed(() => asArray(data.value?.Recent));

const selected = computed(() => admin.services.find((s) => s.Id === serviceId.value));

/** Quantos começaram e não voltaram para encerrar. */
const abandonRate = computed(() => {
  const starts = Number(totals.value.Starts) || 0;
  if (starts === 0) return 0;

  return Math.max(0, ((starts - (Number(totals.value.Finishes) || 0)) / starts) * 100);
});

const averageMinutes = computed(() => {
  const finishes = Number(totals.value.Finishes) || 0;
  if (finishes === 0) return 0;

  return (Number(totals.value.Seconds) || 0) / finishes / 60;
});

async function load() {
  loading.value = true;
  try {
    data.value = await fetchNui("Stats", { Days: days.value, ServiceId: serviceId.value });
  } finally {
    loading.value = false;
  }
}

function setService(value) {
  serviceId.value = value;
  load();
}

function setPeriod(value) {
  days.value = value;
  load();
}

onMounted(load);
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
            @click="setService(null)"
          >
            <span class="min-w-0 flex-1 flex flex-col gap-0.5">
              <p class="truncate">Todos os serviços</p>
              <p class="text-xs opacity-50">Visão geral do programa</p>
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
            @click="setService(service.Id)"
          >
            <span class="min-w-0 flex-1 flex flex-col gap-0.5">
              <p class="truncate">{{ service.Label || service.Name }}</p>
              <p class="text-xs opacity-50 truncate">
                {{ service.Permission || "Sem permissão" }}
              </p>
            </span>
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
            ÚLTIMOS {{ days }} DIAS
          </span>
          <h2 class="text-2xl font-semibold truncate">
            {{ selected ? selected.Label || selected.Name : "Todos os serviços" }}
          </h2>
          <p class="text-white/40 text-sm">
            Coleta, injeção na economia e quem está sustentando o volume.
          </p>
        </div>

        <ScreenTabs />
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button
          v-for="period in PERIODS"
          :key="period.days"
          type="button"
          :disabled="loading"
          :class="[
            'py-2 px-4 rounded-md text-sm font-bold ring-1 transition-colors disabled:opacity-50',
            days === period.days
              ? theme.grayscale
                ? 'text-white bg-white/10 ring-white/20'
                : 'text-main bg-main/10 ring-main/20'
              : 'text-white/50 bg-white/5 ring-white/10 hover:bg-white/10 hover:text-white',
          ]"
          @click="setPeriod(period.days)"
        >
          {{ period.label }}
        </button>
      </div>

      <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide space-y-4">
        <div class="grid grid-cols-6 gap-3">
          <div class="p-4 rounded-md bg-white/5 ring-1 ring-white/10">
            <p class="text-xs text-white/40 flex items-center gap-1.5">
              <Delivery class="size-3.5 min-w-3.5" />Entregas
            </p>
            <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.Deliveries || 0) }}</p>
          </div>
          <div class="p-4 rounded-md bg-white/5 ring-1 ring-white/10">
            <p class="text-xs text-white/40 flex items-center gap-1.5">
              <Stock class="size-3.5 min-w-3.5" />Itens
            </p>
            <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.ItemsGiven || 0) }}</p>
          </div>
          <div class="p-4 rounded-md bg-white/5 ring-1 ring-white/10">
            <p class="text-xs text-white/40 flex items-center gap-1.5">
              <Wallet class="size-3.5 min-w-3.5" />Valor gerado
            </p>
            <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.Value || 0) }}</p>
          </div>
          <div class="p-4 rounded-md bg-white/5 ring-1 ring-white/10">
            <p
              v-tooltip="'Total pago em insumos pelos coletores'"
              class="text-xs text-white/40 flex items-center gap-1.5"
            >
              <Wallet class="size-3.5 min-w-3.5" />Custo pago
            </p>
            <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.CostPaid || 0) }}</p>
          </div>
          <div class="p-4 rounded-md bg-white/5 ring-1 ring-white/10">
            <p
              v-tooltip="`${totals.Starts || 0} rotas iniciadas, ${totals.Finishes || 0} encerradas · ${averageMinutes.toFixed(0)}min em média`"
              class="text-xs text-white/40 flex items-center gap-1.5"
            >
              <Duration class="size-3.5 min-w-3.5" />Abandono
            </p>
            <p class="text-2xl font-extrabold mt-1">{{ abandonRate.toFixed(0) }}%</p>
          </div>
          <div class="p-4 rounded-md bg-white/5 ring-1 ring-white/10">
            <p
              v-tooltip="`Coletores distintos nos últimos ${data?.RawDays ?? 0} dias`"
              class="text-xs text-white/40 flex items-center gap-1.5"
            >
              <PlayersLine class="size-3.5 min-w-3.5" />Coletores
            </p>
            <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.Players || 0) }}</p>
          </div>
        </div>

        <div class="h-40 p-4 rounded-md bg-white/5 ring-1 ring-white/10">
          <DailyChart :rows="daily" field="Deliveries" label="entregas" />
        </div>

        <div class="grid grid-cols-4 gap-3">
          <div class="rounded-md bg-white/5 ring-1 ring-white/10 p-4 space-y-2">
            <p class="text-xs uppercase tracking-widest font-bold text-white/40">Serviços</p>
            <Empty v-if="byService.length === 0" text="Sem movimento no período." />
            <div
              v-for="row in byService"
              :key="row.ServiceId"
              class="flex items-center gap-3 text-sm"
            >
              <span class="flex-1 min-w-0 truncate">{{ row.Name }}</span>
              <span class="text-white/40 text-xs">{{ formatNumber(row.Deliveries) }}</span>
            </div>
          </div>

          <div class="rounded-md bg-white/5 ring-1 ring-white/10 p-4 space-y-2">
            <p class="text-xs uppercase tracking-widest font-bold text-white/40">
              Itens mais coletados
            </p>
            <Empty v-if="topItems.length === 0" text="Sem coleta no período." />
            <div v-for="row in topItems" :key="row.Item" class="flex items-center gap-2 text-sm">
              <span
                class="size-7 min-w-7 rounded bg-contain bg-center bg-no-repeat"
                :style="{ backgroundImage: `url(${getItemImage(row.Item)})` }"
              />
              <span class="flex-1 min-w-0 truncate">{{ getItemName(row.Item) }}</span>
              <span class="text-white/40 text-xs">{{ formatNumber(row.Amount) }}</span>
            </div>
          </div>

          <div class="rounded-md bg-white/5 ring-1 ring-white/10 p-4 space-y-2">
            <p class="text-xs uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
              <span class="flex-1">Coletores</span>
              <Info
                v-tooltip="`O histórico detalhado guarda ${data?.RetentionDays ?? 7} dias — este ranking cobre ${data?.RawDays ?? 0}.`"
                class="size-3.5 min-w-3.5 text-white/25"
              />
            </p>
            <Empty v-if="topPlayers.length === 0" text="Ninguém coletou no período." />
            <div
              v-for="(row, index) in topPlayers"
              :key="row.Passport"
              class="flex items-center gap-2 text-sm"
            >
              <span class="w-5 text-white/25 text-xs">{{ index + 1 }}</span>
              <span class="flex-1 min-w-0">
                <span class="block truncate">{{ row.Name }}</span>
                <span class="block text-xs text-white/25">{{ row.Passport }}</span>
              </span>
              <span class="text-white/40 text-xs">{{ formatNumber(row.Deliveries) }}</span>
            </div>
          </div>

          <div class="rounded-md bg-white/5 ring-1 ring-white/10 p-4 space-y-2">
            <p class="text-xs uppercase tracking-widest font-bold text-white/40">
              Últimas entregas
            </p>
            <Empty v-if="recent.length === 0" text="Nenhuma entrega recente." />
            <div v-for="(row, index) in recent" :key="`${row.Passport}-${row.CreatedAt}-${index}`">
              <div class="flex items-center gap-2 text-sm">
                <span class="flex-1 min-w-0 truncate">{{ row.Name }}</span>
                <span
                  v-if="row.PartySize > 0"
                  v-tooltip="`Em grupo de ${row.PartySize}`"
                  class="text-xs text-white/30 shrink-0"
                >
                  +{{ row.PartySize }}
                </span>
                <span
                  v-if="row.Dropped"
                  v-tooltip="'Parte da carga caiu no chão por peso'"
                  class="text-xs text-amber-400 shrink-0"
                >
                  !
                </span>
              </div>
              <div class="flex items-center gap-2 text-xs text-white/25">
                <span class="flex-1 min-w-0 truncate">{{ row.Service }}</span>
                <span>{{ row.ItemCount }} itens</span>
                <span>{{ formatRelative(row.CreatedAt) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <SettingsDialog :show="showSettings" @close="showSettings = false" />
  </div>
</template>
