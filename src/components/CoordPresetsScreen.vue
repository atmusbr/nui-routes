<script setup>
/**
 * Presets de entregas — os pontos onde o jogador larga a carga.
 *
 * A ORDEM da lista é semântica: o servidor guarda índices desta sequência para
 * escalonar os membros de uma party pelos mesmos pontos. Remover um ponto do
 * meio reindexa tudo depois dele, e é por isso que a coluna do índice aparece.
 */
import { computed, reactive, ref, watch, onMounted } from "vue";
import { admin, refresh, mutate, pushDialog, popDialog, asArray } from "@stores/admin";
import { theme } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import Container from "./Container.vue";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import Empty from "./Empty.vue";
import ActionButton from "./ActionButton.vue";
import Delivery from "@icons/Delivery.vue";
import Plus from "@icons/Plus.vue";
import Trash from "@icons/Trash.vue";
import Copy from "@icons/Copy.vue";
import Pin from "@icons/Pin.vue";
import Eye from "@icons/Eye.vue";
import Warning from "@icons/Warning.vue";

const blank = () => ({ Id: null, Name: "", Coords: [] });

const selected = ref(null);
const form = reactive(blank());
const saving = ref(false);
const removing = ref(false);

const isNew = computed(() => !form.Id);
const usedBy = computed(
  () => admin.coordPresets.find((preset) => preset.Id === form.Id)?.UsedBy ?? 0,
);

// Com um ponto só, o sorteio de "próxima entrega diferente da atual" nunca
// termina — e o laço do servidor não tem Wait. O servidor recusa; aqui o aviso
// aparece antes de o admin gastar o clique.
const tooFew = computed(() => form.Coords.length < 2);

function select(preset) {
  selected.value = preset.Id;
  // asArray e não `|| []`: uma lista vazia vinda do Lua chega como `{}`, que é
  // truthy — o fallback nunca dispararia e o .map estouraria.
  Object.assign(form, {
    Id: preset.Id,
    Name: preset.Name,
    Coords: asArray(preset.Coords).map((point) => ({ ...point })),
  });
}

function create() {
  selected.value = null;
  Object.assign(form, blank());
}

function removePoint(index) {
  form.Coords.splice(index, 1);
}

async function capture(append) {
  await fetchNui("CaptureCoords", { ...form, Append: append });
}

async function preview() {
  await fetchNui("PreviewCoords", { Coords: form.Coords });
}

async function goTo(point) {
  await fetchNui("GoToPoint", point);
}

async function save() {
  saving.value = true;
  try {
    await mutate("SaveCoordPreset", { ...form }, async (response) => {
      await refresh();
      if (response.Preset) select(response.Preset);
    });
  } finally {
    saving.value = false;
  }
}

async function duplicate() {
  await mutate("DuplicateCoordPreset", { Id: form.Id }, async (response) => {
    await refresh();
    if (response.Preset) select(response.Preset);
  });
}

async function confirmRemove() {
  await mutate("DeleteCoordPreset", { Id: form.Id }, async () => {
    removing.value = false;
    await refresh();
    create();
  });
}

watch(removing, (value) => (value ? pushDialog() : popDialog()));

onMounted(() => {
  // Volta da captura no mundo com os pontos que o admin marcou.
  if (admin.form && "Coords" in admin.form) {
    Object.assign(form, blank(), admin.form);
    selected.value = admin.form.Id ?? null;
    admin.form = null;
    return;
  }

  if (admin.coordPresets.length > 0) select(admin.coordPresets[0]);
});
</script>

<template>
  <div class="h-full flex gap-6">
    <div class="w-72 shrink-0 flex flex-col gap-3">
      <div class="flex items-center gap-2">
        <p class="flex-1 text-xs uppercase tracking-widest font-bold text-white/40 px-1">
          Presets
        </p>
        <ActionButton type="primary" :icon="Plus" tooltip="Novo preset" @click="create" />
      </div>

      <Container class="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
        <Empty v-if="admin.coordPresets.length === 0" text="Nenhum preset." />

        <button
          v-for="preset in admin.coordPresets"
          :key="preset.Id"
          type="button"
          :class="[
            'w-full text-left py-3 px-4 flex items-center gap-3 transition-colors border-b border-white/5 last:border-0',
            selected === preset.Id ? 'bg-white/10' : 'hover:bg-white/5',
          ]"
          @click="select(preset)"
        >
          <Delivery
            :class="['size-4 min-w-4', theme.grayscale ? 'text-white/60' : 'text-main']"
          />
          <span class="flex-1 min-w-0">
            <span class="block truncate text-sm font-semibold">{{ preset.Name }}</span>
            <span class="block truncate text-xs text-white/30">
              {{ preset.Count }} entregas · {{ preset.UsedBy }} serviço(s)
            </span>
          </span>
        </button>
      </Container>
    </div>

    <Container class="flex-1 min-w-0 flex flex-col">
      <div class="flex items-center gap-3 py-4 px-6 border-b border-white/5 shrink-0">
        <p class="flex-1 font-bold truncate">{{ isNew ? "Novo preset" : form.Name }}</p>

        <ActionButton
          type="secondary"
          :icon="Eye"
          tooltip="Mostrar todos os pontos no mundo (30s)"
          :disabled="form.Coords.length === 0"
          @click="preview"
        />
        <template v-if="!isNew">
          <ActionButton type="tertiary" :icon="Copy" tooltip="Duplicar preset" @click="duplicate" />
          <ActionButton
            type="destroy"
            :icon="Trash"
            :tooltip="usedBy > 0 ? `${usedBy} serviço(s) usam este preset` : 'Excluir preset'"
            :disabled="usedBy > 0"
            @click="removing = true"
          />
        </template>
      </div>

      <div class="p-6 pb-4 space-y-3 shrink-0">
        <Input v-model="form.Name" label="Nome do preset" placeholder="Padrão" />

        <div class="flex items-center gap-3">
          <button
            type="button"
            class="flex-1 py-2.5 rounded-md text-sm bg-white/10 hover:bg-white/20 transition-colors"
            @click="capture(true)"
          >
            Adicionar pontos no mundo
          </button>
          <button
            type="button"
            class="flex-1 py-2.5 rounded-md text-sm bg-white/5 hover:bg-white/10 text-white/60 transition-colors"
            @click="capture(false)"
          >
            Refazer a lista do zero
          </button>
        </div>

        <p class="text-xs text-white/30 px-1">
          No mundo: <b>E</b> marca um ponto, <b>BACKSPACE</b> desfaz o último, <b>ENTER</b>
          conclui e <b>F</b> cancela sem alterar nada.
        </p>

        <p v-if="tooFew" class="text-xs text-amber-400 flex items-center gap-1.5 px-1">
          <Warning class="size-3.5 min-w-3.5" />
          Um preset precisa de pelo menos dois pontos — com um só, o sorteio da próxima entrega
          não teria para onde ir.
        </p>
      </div>

      <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-6">
        <div
          class="flex items-center gap-3 pb-2 text-xs uppercase tracking-widest font-bold text-white/40"
        >
          <span class="w-10">#</span>
          <span class="flex-1">Coordenada</span>
          <span class="w-16"></span>
        </div>

        <Empty v-if="form.Coords.length === 0" text="Nenhuma entrega cadastrada." />

        <div
          v-for="(point, index) in form.Coords"
          :key="`${index}-${point.x}-${point.y}`"
          class="flex items-center gap-3 py-2 border-b border-white/5 last:border-0 text-sm"
        >
          <span class="w-10 text-white/30">{{ index + 1 }}</span>
          <span class="flex-1 min-w-0 truncate font-mono text-xs text-white/60">
            {{ Number(point.x).toFixed(2) }}, {{ Number(point.y).toFixed(2) }},
            {{ Number(point.z).toFixed(2) }}
          </span>
          <ActionButton type="tertiary" :icon="Pin" tooltip="Ir até o ponto" @click="goTo(point)" />
          <ActionButton
            type="destroy"
            :icon="Trash"
            tooltip="Remover ponto"
            @click="removePoint(index)"
          />
        </div>
      </div>

      <div class="p-6 pt-4 shrink-0">
        <button
          type="button"
          :class="[
            'w-full rounded-lg py-3 transition-colors font-medium',
            theme.grayscale
              ? 'bg-white text-from hover:bg-neutral-300 disabled:bg-white/50'
              : 'bg-main hover:bg-mainHover text-mainText disabled:bg-main/50',
          ]"
          :disabled="saving || !form.Name || tooFew"
          @click="save"
        >
          {{ isNew ? "Criar preset" : "Salvar preset" }}
        </button>
      </div>
    </Container>

    <Dialog
      :show="removing"
      title="Excluir preset"
      :icon="Trash"
      confirm-text="Excluir"
      @close="removing = false"
      @confirm="confirmRemove"
    >
      <p class="text-sm text-white/60 text-center">
        Excluir <b>{{ form.Name }}</b> é permanente. Serviços que usam este preset precisam ser
        apontados para outro antes.
      </p>
    </Dialog>
  </div>
</template>
