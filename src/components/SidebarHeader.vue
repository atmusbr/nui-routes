<script setup>
/**
 * Cabeçalho da coluna esquerda: ícone do resource, nome, e o botão que abre as
 * configurações globais.
 *
 * Aparece igual em todas as telas do painel — no helicrash e no crafting ele é
 * repetido dentro de cada tela; aqui está num componente só para as cinco não
 * divergirem na primeira vez que alguém mexer no espaçamento.
 */
import { theme } from "@stores/theme";
import ActionButton from "./ActionButton.vue";
import Delivery from "@icons/Delivery.vue";
import Settings from "@icons/Settings.vue";

defineEmits(["settings"]);
</script>

<template>
  <div class="flex items-center justify-between gap-3">
    <div class="flex items-center gap-3 min-w-0">
      <div
        :class="[
          'size-11 min-w-11 rounded-lg flex items-center justify-center ring-1',
          theme.grayscale
            ? 'bg-white/10 text-white ring-white/20'
            : 'bg-main/10 text-main ring-main/20',
        ]"
      >
        <Delivery class="size-5" />
      </div>
      <div class="min-w-0">
        <h1 class="text-lg font-bold leading-4">ROTAS</h1>
        <span class="text-xs text-white/40 font-bold leading-4">PAINEL ADMINISTRATIVO</span>
      </div>
    </div>

    <ActionButton
      type="primary"
      size="md"
      :icon="Settings"
      tooltip="Configurações"
      @click="$emit('settings')"
    />
  </div>
</template>
