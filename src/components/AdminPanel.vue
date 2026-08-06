<script setup>
/**
 * Casca do painel administrativo. Overlay full-viewport com o mesmo fundo de
 * scribbles da tela do jogador e um cartão central de tamanho fixo — o padrão
 * dos AdminPanel de helicrash, crafting, garages e chest.
 *
 * Não desenha faixa de topo nem abas: cada tela traz sua própria coluna
 * esquerda (ícone do resource + lista) e seu próprio cabeçalho com as abas.
 * Configurações não são uma tela, são um dialog aberto pela engrenagem.
 */
import { admin, setData, refresh } from "@stores/admin";
import { theme } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import { useNuiEvent } from "@composables/useNuiEvent";
import { useKeyboard } from "@composables/useKeyboard";
import ServicesScreen from "./ServicesScreen.vue";
import ItemPresetsScreen from "./ItemPresetsScreen.vue";
import CoordPresetsScreen from "./CoordPresetsScreen.vue";
import StatsScreen from "./StatsScreen.vue";
import LiveScreen from "./LiveScreen.vue";
import Scribble from "@icons/Scribble.vue";

const SCREENS = {
  services: ServicesScreen,
  items: ItemPresetsScreen,
  coords: CoordPresetsScreen,
  stats: StatsScreen,
  live: LiveScreen,
};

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

function close() {
  admin.isOpen = false;
  fetchNui("AdminClose", {});
}

useKeyboard("Escape", () => {
  // Não fecha o painel por cima de um dialog — o de cima se fecha sozinho pelo X
  // ou pelo clique fora.
  if (admin.isOpen && admin.openDialogs === 0) close();
});
</script>

<template>
  <div
    :class="[
      'absolute inset-0 size-full flex items-center justify-center',
      admin.isOpen ? 'pointer-events-auto' : 'pointer-events-none',
    ]"
  >
    <Transition name="fade">
      <!-- bg-full, não bg-default: o `default` deste resource é o gradiente horizontal
           da tela do jogador, que se dissolve em 60% da largura. Atrás de um cartão
           centralizado isso deixa a metade direita sem escurecimento e o jogo aparece
           por trás do painel. Mesma distinção que o lscustoms faz. -->
      <div
        v-if="admin.isOpen"
        class="absolute z-0 top-0 left-0 size-full bg-full pointer-events-none"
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
              theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle',
            ]"
          />
          <Scribble
            :class="[
              'absolute -top-[29.5rem] -left-[25rem] w-[50rem] h-[50rem]',
              theme.grayscale ? 'text-white opacity-50' : 'text-main',
            ]"
          />
          <div
            :class="[
              'absolute -top-[17.5rem] -left-[15.5rem] w-[60rem] h-[60rem] opacity-20',
              theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle',
            ]"
          />
          <Scribble
            :class="[
              'absolute -bottom-[14.5rem] -right-[12rem] w-[50rem] h-[50rem] opacity-5',
              theme.grayscale ? 'text-white' : 'text-main',
            ]"
          />
          <div
            :class="[
              'absolute -bottom-[15rem] -right-[8.25rem] w-[46rem] h-[45rem] opacity-40',
              theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle',
            ]"
          />
          <Scribble
            :class="[
              'absolute -bottom-[12.5rem] -right-[5.75rem] w-[36rem] h-[35rem]',
              theme.grayscale ? 'text-white opacity-50' : 'text-main',
            ]"
          />
          <div
            :class="[
              'absolute -bottom-[20.5rem] -right-[17.5rem] w-[60rem] h-[60rem] opacity-20',
              theme.grayscale ? 'bg-shadow-circle-grayscale' : 'bg-shadow-circle',
            ]"
          />
        </div>
      </div>
    </Transition>

    <Transition name="zoom">
      <div
        v-if="admin.isOpen"
        class="relative w-[87rem] h-[51rem] rounded-2xl p-10 flex items-stretch gap-8 bg-from/90 ring-1 ring-white/10"
      >
        <Transition name="fade-fast" mode="out-in">
          <component :is="SCREENS[admin.screen]" :key="admin.screen" />
        </Transition>
      </div>
    </Transition>
  </div>
</template>
