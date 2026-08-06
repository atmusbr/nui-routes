<script setup>
/**
 * Configurações gerais. Três números que eram literais no código: a carência
 * entre entregas (`DELIVERY_COOLDOWN = 1200` em server/core.lua) e os dois
 * parâmetros da coleta de estatísticas.
 *
 * Deliberadamente curto — cada campo aqui é uma decisão que sai do código e
 * passa a poder ser mudada em produção, então só entra o que tem motivo real.
 */
import { reactive, ref, watch, onUnmounted } from "vue";
import { admin, mutate, pushDialog, popDialog } from "@stores/admin";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import Settings from "@icons/Settings.vue";

const props = defineProps({ show: { type: Boolean } });
const emit = defineEmits(["close"]);

const form = reactive({ DeliveryCooldown: 1200, RetentionDays: 7, FlushSeconds: 60 });
const saving = ref(false);

watch(
  () => props.show,
  (value) => {
    if (value) {
      Object.assign(form, admin.settings);
      pushDialog();
    } else {
      popDialog();
    }
  },
);

// Cada tela instancia o seu SettingsDialog, então trocar de aba com ele aberto
// destruiria o componente sem o watch acima chegar a decrementar — e o contador
// preso em 1 faria o Escape parar de fechar o painel para sempre.
onUnmounted(() => {
  if (props.show) popDialog();
});

async function save() {
  saving.value = true;
  try {
    await mutate("SaveSettings", { ...form }, (response) => {
      admin.settings = response.Settings;
      emit("close");
    });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Dialog
    :show="show"
    title="Configurações"
    :icon="Settings"
    confirm-text="Salvar"
    :loading="saving"
    @close="emit('close')"
    @confirm="save"
  >
    <div class="space-y-3 text-left">
      <Input
        v-model="form.DeliveryCooldown"
        label="Carência entre entregas (ms)"
        number
        step="100"
        :number-min="250"
        :number-max="60000"
      />
      <p class="text-xs text-white/40 px-1">
        Tempo mínimo entre duas coletas do mesmo jogador. Serve contra automação — abaixar demais
        deixa a rota render por velocidade de clique.
      </p>

      <Input
        v-model="form.RetentionDays"
        label="Retenção do histórico (dias)"
        number
        step="1"
        :number-min="1"
        :number-max="365"
      />
      <p class="text-xs text-white/40 px-1">
        Quanto tempo cada entrega fica guardada individualmente. Os totais por dia e por item são
        permanentes e não dependem disto — só o ranking de coletores e as últimas entregas encolhem.
      </p>

      <Input
        v-model="form.FlushSeconds"
        label="Intervalo de gravação (s)"
        number
        step="5"
        :number-min="10"
        :number-max="600"
      />
      <p class="text-xs text-white/40 px-1">
        As entregas são acumuladas em memória e gravadas em lote. Intervalo maior alivia o banco;
        menor deixa o painel mais próximo do tempo real.
      </p>
    </div>
  </Dialog>
</template>
