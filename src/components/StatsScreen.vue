<script setup>
/**
 * Estatísticas. Antes desta entrega nada era medido: cada entrega virava um
 * embed no Discord e sumia.
 *
 * Duas fontes com alcances diferentes: os totais e o gráfico vêm do agregado
 * diário, que é permanente; jogadores e últimas entregas vêm do histórico
 * bruto, que é purgado. As seções que dependem do bruto dizem isso — mostrar
 * "top jogadores dos últimos 90 dias" com 7 dias de dado seria mentira.
 */
import { computed, ref, onMounted } from "vue";
import { admin, asArray } from "@stores/admin";
import { theme, getItemName, getItemImage } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import { formatNumber, formatRelative } from "@utils/format";
import Container from "./Container.vue";
import Empty from "./Empty.vue";
import DailyChart from "./DailyChart.vue";
import Dropdown from "./Dropdown.vue";
import ChevronDown from "@icons/ChevronDown.vue";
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

const totals = computed(() => data.value?.Totals || {});

// Listas vazias voltam do Lua como `{}` — truthy, então `|| []` não salvaria o
// .reduce do gráfico nem o v-for. Todas as listas passam por aqui.
const daily = computed(() => asArray(data.value?.Daily));
const byService = computed(() => asArray(data.value?.Services));
const topItems = computed(() => asArray(data.value?.Items));
const topPlayers = computed(() => asArray(data.value?.Players));
const recent = computed(() => asArray(data.value?.Recent));

const serviceName = computed(
  () =>
    admin.services.find((service) => service.Id === serviceId.value)?.Label ||
    admin.services.find((service) => service.Id === serviceId.value)?.Name ||
    "Todos os serviços",
);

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

function setPeriod(value) {
  days.value = value;
  load();
}

function setService(value) {
  serviceId.value = value;
  load();
}

onMounted(load);
</script>

<template>
  <div class="h-full flex flex-col gap-4">
    <div class="flex items-center gap-2 shrink-0">
      <button
        v-for="period in PERIODS"
        :key="period.days"
        type="button"
        :disabled="loading"
        :class="[
          'py-2 px-4 rounded-md text-sm transition-colors disabled:opacity-50',
          days === period.days
            ? theme.grayscale
              ? 'bg-white/15 text-white font-semibold'
              : 'bg-main/20 text-main font-semibold'
            : 'bg-white/5 text-white/40 hover:text-white',
        ]"
        @click="setPeriod(period.days)"
      >
        {{ period.label }}
      </button>

      <div class="ml-auto w-64">
        <Dropdown>
          <template #trigger="{ toggle }">
            <Container class="py-2.5 px-4 cursor-pointer flex items-center gap-3" @click="toggle">
              <span class="flex-1 truncate text-sm">{{ serviceName }}</span>
              <ChevronDown class="size-4 min-w-4 text-white/30" />
            </Container>
          </template>
          <template #content="{ close }">
            <div class="w-64 py-1 max-h-64 overflow-y-auto scrollbar-hide">
              <button
                type="button"
                class="w-full text-left py-2.5 px-4 text-sm hover:bg-white/5 transition-colors"
                @click="(setService(null), close())"
              >
                Todos os serviços
              </button>
              <button
                v-for="service in admin.services"
                :key="service.Id"
                type="button"
                class="w-full text-left py-2.5 px-4 text-sm hover:bg-white/5 transition-colors truncate"
                @click="(setService(service.Id), close())"
              >
                {{ service.Label || service.Name }}
              </button>
            </div>
          </template>
        </Dropdown>
      </div>
    </div>

    <div class="grid grid-cols-6 gap-3 shrink-0 stagger">
      <Container class="p-4">
        <p class="text-xs text-white/40 flex items-center gap-1.5">
          <Delivery class="size-3.5 min-w-3.5" />Entregas
        </p>
        <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.Deliveries || 0) }}</p>
      </Container>
      <Container class="p-4">
        <p class="text-xs text-white/40 flex items-center gap-1.5">
          <Stock class="size-3.5 min-w-3.5" />Itens
        </p>
        <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.ItemsGiven || 0) }}</p>
      </Container>
      <Container class="p-4">
        <p class="text-xs text-white/40 flex items-center gap-1.5">
          <Wallet class="size-3.5 min-w-3.5" />Valor gerado
        </p>
        <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.Value || 0) }}</p>
      </Container>
      <Container class="p-4">
        <p v-tooltip="'Total pago em insumos pelos jogadores'" class="text-xs text-white/40 flex items-center gap-1.5">
          <Wallet class="size-3.5 min-w-3.5" />Custo pago
        </p>
        <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.CostPaid || 0) }}</p>
      </Container>
      <Container class="p-4">
        <p
          v-tooltip="`${totals.Starts || 0} rotas iniciadas, ${totals.Finishes || 0} encerradas · ${averageMinutes.toFixed(0)}min em média`"
          class="text-xs text-white/40 flex items-center gap-1.5"
        >
          <Duration class="size-3.5 min-w-3.5" />Abandono
        </p>
        <p class="text-2xl font-extrabold mt-1">{{ abandonRate.toFixed(0) }}%</p>
      </Container>
      <Container class="p-4">
        <p
          v-tooltip="`Coletores distintos nos últimos ${data?.RawDays ?? 0} dias`"
          class="text-xs text-white/40 flex items-center gap-1.5"
        >
          <PlayersLine class="size-3.5 min-w-3.5" />Coletores
        </p>
        <p class="text-2xl font-extrabold mt-1">{{ formatNumber(totals.Players || 0) }}</p>
      </Container>
    </div>

    <Container class="h-40 p-4 shrink-0">
      <DailyChart :rows="daily" field="Deliveries" label="entregas" />
    </Container>

    <div class="flex-1 min-h-0 grid grid-cols-4 gap-4">
      <Container class="flex flex-col min-h-0">
        <p class="text-xs uppercase tracking-widest font-bold text-white/40 p-4 pb-2 shrink-0">
          Serviços
        </p>
        <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-4 pb-4">
          <Empty v-if="byService.length === 0" text="Sem movimento no período." />
          <div
            v-for="row in byService"
            :key="row.ServiceId"
            class="flex items-center gap-3 py-2 border-b border-white/5 last:border-0 text-sm"
          >
            <span class="flex-1 min-w-0 truncate">{{ row.Name }}</span>
            <span class="text-white/40 text-xs">{{ formatNumber(row.Deliveries) }}</span>
          </div>
        </div>
      </Container>

      <Container class="flex flex-col min-h-0">
        <p class="text-xs uppercase tracking-widest font-bold text-white/40 p-4 pb-2 shrink-0">
          Itens mais coletados
        </p>
        <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-4 pb-4">
          <Empty v-if="topItems.length === 0" text="Sem coleta no período." />
          <div
            v-for="row in topItems"
            :key="row.Item"
            class="flex items-center gap-3 py-1.5 border-b border-white/5 last:border-0 text-sm"
          >
            <div
              class="size-7 min-w-7 bg-contain bg-center bg-no-repeat"
              :style="{ backgroundImage: `url(${getItemImage(row.Item)})` }"
            ></div>
            <span class="flex-1 min-w-0 truncate">{{ getItemName(row.Item) }}</span>
            <span class="text-white/40 text-xs">{{ formatNumber(row.Amount) }}</span>
          </div>
        </div>
      </Container>

      <Container class="flex flex-col min-h-0">
        <div class="flex items-center gap-2 p-4 pb-2 shrink-0">
          <p class="flex-1 text-xs uppercase tracking-widest font-bold text-white/40">
            Coletores
          </p>
          <Info
            v-tooltip="`O histórico detalhado guarda ${data?.RetentionDays ?? 7} dias — este ranking cobre ${data?.RawDays ?? 0}.`"
            class="size-3.5 min-w-3.5 text-white/25"
          />
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-4 pb-4">
          <Empty v-if="topPlayers.length === 0" text="Ninguém coletou no período." />
          <div
            v-for="(row, index) in topPlayers"
            :key="row.Passport"
            class="flex items-center gap-3 py-2 border-b border-white/5 last:border-0 text-sm"
          >
            <span class="w-5 text-white/25 text-xs">{{ index + 1 }}</span>
            <span class="flex-1 min-w-0">
              <span class="block truncate">{{ row.Name }}</span>
              <span class="block text-xs text-white/25">{{ row.Passport }}</span>
            </span>
            <span class="text-white/40 text-xs">{{ formatNumber(row.Deliveries) }}</span>
          </div>
        </div>
      </Container>

      <Container class="flex flex-col min-h-0">
        <p class="text-xs uppercase tracking-widest font-bold text-white/40 p-4 pb-2 shrink-0">
          Últimas entregas
        </p>
        <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-4 pb-4">
          <Empty v-if="recent.length === 0" text="Nenhuma entrega recente." />
          <div
            v-for="(row, index) in recent"
            :key="`${row.Passport}-${row.CreatedAt}-${index}`"
            class="py-2 border-b border-white/5 last:border-0"
          >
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
            <div class="flex items-center gap-2 text-xs text-white/25 mt-0.5">
              <span class="flex-1 min-w-0 truncate">{{ row.Service }}</span>
              <span>{{ row.ItemCount }} itens</span>
              <span>{{ formatRelative(row.CreatedAt) }}</span>
            </div>
          </div>
        </div>
      </Container>
    </div>
  </div>
</template>
