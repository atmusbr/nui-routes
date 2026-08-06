<script setup>
/**
 * Casca do painel administrativo: abas, cabeçalho e o roteamento entre as telas.
 *
 * Overlay `absolute inset-0` por cima da tela do jogador — os dois modos vivem
 * no mesmo bundle porque o resource é um só, mas nunca aparecem juntos: o Lua
 * fecha um antes de abrir o outro.
 */
import { ref } from "vue";
import { admin, setData, refresh, activeRoutes } from "@stores/admin";
import { theme } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import ServicesScreen from "./ServicesScreen.vue";
import ItemPresetsScreen from "./ItemPresetsScreen.vue";
import CoordPresetsScreen from "./CoordPresetsScreen.vue";
import StatsScreen from "./StatsScreen.vue";
import LiveScreen from "./LiveScreen.vue";
import SettingsDialog from "./SettingsDialog.vue";
import ActionButton from "./ActionButton.vue";
import Pin from "@icons/Pin.vue";
import Stock from "@icons/Stock.vue";
import Delivery from "@icons/Delivery.vue";
import Chart from "@icons/Chart.vue";
import Play from "@icons/Play.vue";
import Settings from "@icons/Settings.vue";
import Close from "@icons/Close.vue";

const TABS = [
  { key: "services", label: "Serviços", icon: Pin },
  { key: "items", label: "Insumos", icon: Stock },
  { key: "coords", label: "Entregas", icon: Delivery },
  { key: "stats", label: "Estatísticas", icon: Chart },
  { key: "live", label: "Ao vivo", icon: Play },
];

const SCREENS = {
  services: ServicesScreen,
  items: ItemPresetsScreen,
  coords: CoordPresetsScreen,
  stats: StatsScreen,
  live: LiveScreen,
};

const configuring = ref(false);

useNuiEvent("AdminOpen", (payload) => {
  setData(payload);

  // O Lua devolve o rascunho do formulário quando a NUI reabre depois de uma
  // captura no mundo. `Coords` só existe no formulário de preset de entregas —
  // é o que diz para qual aba voltar sem precisar de um campo extra no payload.
  admin.form = payload?.Form || null;

  if (admin.form) {
    admin.screen = "Coords" in admin.form ? "coords" : "services";
  }

  admin.isOpen = true;
});

useNuiEvent("AdminClose", () => {
  admin.isOpen = false;
  admin.form = null;
});

// Um serviço editado por outro admin (ou por este, em outra aba) chega por aqui.
useNuiEvent("ServiceSynced", () => refresh());

useKeyboard("Escape", () => {
  if (!admin.isOpen || admin.openDialogs > 0) return;
  close();
});

function close() {
  admin.isOpen = false;
  fetchNui("AdminClose", {});
}
</script>

<template>
  <Transition name="fade">
    <div
      v-if="admin.isOpen"
      class="absolute inset-0 z-30 bg-default bg-opacity-95 flex flex-col p-10 gap-6"
    >
      <div class="flex items-center gap-6 shrink-0">
        <div class="flex-1 min-w-0">
          <h1 class="text-3xl font-extrabold">Rotas de Suprimentos</h1>
          <p class="text-white/30 text-sm mt-1">
            {{ admin.services.length }} serviço(s) ·
            {{ admin.itemPresets.length }} preset(s) de insumos ·
            {{ admin.coordPresets.length }} preset(s) de entregas
            <span v-if="activeRoutes > 0" class="text-white/50">
              · <b>{{ activeRoutes }}</b> em rota agora
            </span>
          </p>
        </div>

        <ActionButton
          type="tertiary"
          size="md"
          :icon="Settings"
          tooltip="Configurações gerais"
          @click="configuring = true"
        />
        <ActionButton
          type="tertiary"
          size="md"
          :icon="Close"
          tooltip="Fechar (ESC)"
          @click="close"
        />
      </div>

      <nav class="flex items-center gap-2 shrink-0">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          type="button"
          :class="[
            'flex items-center gap-2 py-2.5 px-5 rounded-md text-sm transition-colors',
            admin.screen === tab.key
              ? theme.grayscale
                ? 'bg-white text-from font-semibold'
                : 'bg-main text-mainText font-semibold'
              : 'bg-white/5 text-white/50 hover:text-white hover:bg-white/10',
          ]"
          @click="admin.screen = tab.key"
        >
          <component :is="tab.icon" class="size-4 min-w-4" />
          {{ tab.label }}
        </button>
      </nav>

      <div class="flex-1 min-h-0">
        <Transition name="fade-fast" mode="out-in">
          <component :is="SCREENS[admin.screen]" :key="admin.screen" />
        </Transition>
      </div>

      <SettingsDialog :show="configuring" @close="configuring = false" />
    </div>
  </Transition>
</template>
