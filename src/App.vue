<script setup>
import { notify } from "@stores/notifications";
import { onMounted } from "vue";
import { useSettingsStore } from "@stores/settings";
import registerTheme from "@utils/registerTheme";
import AdminPanel from "@components/AdminPanel.vue";
import CardSlot from "@components/CardSlot.vue";
import Toasts from "@components/Toasts.vue";
import Scribble from "@icons/Scribble.vue";
import { formatNumber as money } from "@utils/formatNumber";
import itemImage from "@utils/itemImage";
import { theme } from "./stores/theme";
import { useKeyboard } from "./composables/useKeyboard";
import { useNuiEvent } from "./composables/useNuiEvent";

const settings = useSettingsStore();

const start = () => {
  if (settings.activeItems.length <= 0) return;
  settings.start();
};
const toggle = (index) => {
  if (settings.items[index])
    settings.items[index].Active = !settings.items[index].Active;
};

useNuiEvent("Open", (payload) => {
  const [active, items, name] = payload;
  settings.active = active;
  settings.name = name;
  settings.items = items;
  settings.display = true;
})

useNuiEvent("Close", () => {
  settings.display = false;
})

useKeyboard("Escape", () => {
  settings.close();
});

onMounted(() => {
  registerTheme({
    main: {
      rgb: true,
      fromTo: true,
      hover: true,
      grayscaleCheck: true,
      default: "#5865f2",
    },
    mainText: { rgb: true, default: "#ffffff" },
    shadow: { variable: "shadow", default: true },
    currency: { variable: "currency", default: "$" },
    // Catálogo de itens do vRP (ListItem). Sem isto o ItemSelect do painel
    // administrativo abre vazio e não há como montar um preset de insumos.
    items: { variable: "items", default: {} },
    "accept-letter": { rgb: true, default: "#dcffe9" },
    "accept-background": { rgb: true, hover: true, default: "#3fa466" },
    "reject-letter": { rgb: true, default: "#ffe8e8" },
    "reject-background": { rgb: true, hover: true, default: "#ad4443" },
  });
});

useNuiEvent("Notify", (payload) => {
  const { Title, Message, Type } = payload ?? {};
  if (Message) notify({ type: Type, title: Title, text: Message });
});
</script>

<template>
  <div class="size-full flex items-center justify-center">
    <Transition name="fade">
      <div
        v-if="settings.display"
        class="absolute z-0 top-0 left-0 size-full bg-default pointer-events-none"
      >
        <div class="opacity-50">
          <Scribble
            :class="[
              'absolute -top-[25rem] -left-[17.5rem] w-[50rem] h-[50rem] opacity-5',
              theme.grayscale ? 'text-white' : 'text-main',
            ]"
          />
          <div
            :class="[
              'absolute -top-[34.5rem] -left-[30rem] w-[60rem] h-[60rem] opacity-40',
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle',
            ]"
          ></div>
          <Scribble
            :class="[
              'absolute -top-[29.5rem] -left-[25rem] w-[50rem] h-[50rem]',
              theme.grayscale ? 'text-white opacity-50' : 'text-main',
            ]"
          />
          <div
            :class="[
              'absolute -top-[17.5rem] -left-[15.5rem] w-[60rem] h-[60rem] opacity-20',
              theme.grayscale
                ? 'bg-shadow-circle-grayscale'
                : 'bg-shadow-circle',
            ]"
          ></div>
        </div>
      </div>
    </Transition>
    <Transition name="fade-left">
      <div
        v-if="settings.display"
        :class="[
          'absolute z-10 top-1/2 -translate-y-1/2 left-16 py-16 flex flex-col gap-6 h-full overflow-hidden',
          { 'pointer-events-none': settings.loading },
        ]"
      >
        <div
          class="relative w-[25.875rem] h-full flex flex-col items-stretch gap-6"
        >
          <div class="space-y-1">
            <h1 class="text-4xl font-extrabold">{{ settings.name }}</h1>
            <p class="text-white/30">Selecione os insumos desejados</p>
          </div>

          <div
            class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide grid grid-cols-3 gap-3 auto-rows-min"
          >
            <CardSlot
              v-for="(item, index) in settings.items"
              :key="item.Index"
              :active="item.Active"
              click
              @click="toggle(index)"
            >
              <div class="flex-1 w-full relative z-10">
                <div
                  class="h-full w-full bg-contain bg-center bg-no-repeat"
                  :style="{
                    backgroundImage: `url(${itemImage(item.Index)})`,
                  }"
                ></div>
              </div>
              <div
                :class="[
                  'text-center text-xs transition-colors truncate',
                  item.Active
                    ? theme.grayscale
                      ? 'text-white'
                      : 'text-main'
                    : 'text-white/30 ' +
                      (theme.grayscale
                        ? 'group-hover:text-white'
                        : 'group-hover:text-main'),
                ]"
              >
                {{ item.Name }}
              </div>
            </CardSlot>
          </div>

          <div
            class="bg-from/40 py-4 px-6 rounded flex flex-col items-stretch gap-2 relative overflow-hidden"
          >
            <div
              v-if="settings.active"
              class="absolute top-0 left-0 w-full h-full"
            ></div>
            <div class="flex items-center justify-between gap-2">
              <p class="text-white/50">Insumos Selecionados</p>
              <p>{{ settings.activeItems.length }}</p>
            </div>
            <div class="flex items-center justify-between gap-2">
              <p class="text-white/50">Custo da Rota</p>
              <p>{{ theme.currency }} {{ money(settings.price) }}</p>
            </div>
          </div>

          <div class="space-y-2">
            <button
              v-if="settings.active"
              class="relative block w-full rounded p-3 font-medium text-reject-letter bg-reject-background transition-colors hover:bg-reject-backgroundHover tracking-widest"
              @click="settings.finish"
            >
              Finalizar Rota
            </button>
            <button
              v-else
              class="relative block w-full rounded p-3 font-medium text-accept-letter bg-accept-background transition-colors hover:bg-accept-backgroundHover tracking-widest"
              @click="start"
            >
              Iniciar Rota
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Painel administrativo como irmão da tela do jogador, não dentro dela: são dois modos
         independentes, abertos por caminhos diferentes (target x comando), e o admin precisa poder
         abrir o painel sem que o estado da tela de insumos interfira. -->
    <AdminPanel />
    <Toasts />
  </div>
</template>
