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
import SidebarHeader from "./SidebarHeader.vue";
import ScreenTabs from "./ScreenTabs.vue";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import Empty from "./Empty.vue";
import ActionButton from "./ActionButton.vue";
import SettingsDialog from "./SettingsDialog.vue";
import Plus from "@icons/Plus.vue";
import Trash from "@icons/Trash.vue";
import Copy from "@icons/Copy.vue";
import Pin from "@icons/Pin.vue";
import Eye from "@icons/Eye.vue";
import Warning from "@icons/Warning.vue";

const blank = () => ({ Id: null, Name: "", Coords: [] });

const selectedId = ref();
const editing = ref(false);
const form = reactive(blank());
const formKey = ref(0);
const saving = ref(false);
const showDelete = ref(false);
const showSettings = ref(false);

const usedBy = computed(
  () => admin.coordPresets.find((preset) => preset.Id === form.Id)?.UsedBy ?? 0,
);

// Com um ponto só, o sorteio de "próxima entrega diferente da atual" nunca
// termina — e o laço do servidor não tem Wait. O servidor recusa; aqui o aviso
// aparece antes de o admin gastar o clique.
const tooFew = computed(() => form.Coords.length < 2);

function setForm(value) {
  // asArray e não `|| []`: uma lista vazia vinda do Lua chega como `{}`, que é
  // truthy — o fallback nunca dispararia e o .map estouraria.
  Object.assign(form, blank(), value || {}, {
    Coords: asArray(value?.Coords).map((point) => ({ ...point })),
  });
  selectedId.value = value?.Id ?? undefined;
  editing.value = true;
  formKey.value++;
}

function cancel() {
  Object.assign(form, blank());
  selectedId.value = undefined;
  editing.value = false;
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
      if (response.Preset) setForm(response.Preset);
    });
  } finally {
    saving.value = false;
  }
}

async function duplicate() {
  await mutate("DuplicateCoordPreset", { Id: form.Id }, async (response) => {
    await refresh();
    if (response.Preset) setForm(response.Preset);
  });
}

async function confirmRemove() {
  await mutate("DeleteCoordPreset", { Id: form.Id }, async () => {
    showDelete.value = false;
    await refresh();
    cancel();
  });
}

watch(showDelete, (value) => (value ? pushDialog() : popDialog()));

onMounted(() => {
  // Volta da captura no mundo com os pontos que o admin marcou.
  if (admin.form && "Coords" in admin.form) {
    setForm(admin.form);
    admin.form = null;
    return;
  }

  if (admin.coordPresets.length > 0) setForm(admin.coordPresets[0]);
});
</script>

<template>
  <div class="size-full flex items-stretch gap-10">
    <div class="w-80 min-w-80 flex flex-col gap-4">
      <SidebarHeader @settings="showSettings = true" />

      <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
        <Empty v-if="admin.coordPresets.length === 0" text="Nenhum preset cadastrado ainda." />
        <div v-else class="space-y-2">
          <button
            v-for="preset in admin.coordPresets"
            :key="preset.Id"
            type="button"
            :class="[
              'w-full flex items-center gap-3 py-3 px-4 rounded-md text-left ring-1 transition',
              selectedId === preset.Id
                ? theme.grayscale
                  ? 'bg-white text-from'
                  : 'bg-main text-mainText'
                : 'bg-white/5 ring-white/10 hover:bg-white/10',
            ]"
            :disabled="selectedId === preset.Id"
            @click="setForm(preset)"
          >
            <span class="min-w-0 flex-1 flex flex-col gap-0.5">
              <p class="truncate">{{ preset.Name }}</p>
              <p class="text-xs opacity-50">
                {{ preset.Count }} entregas · {{ preset.UsedBy }} serviço(s)
              </p>
            </span>
          </button>
        </div>
      </div>

      <button
        type="button"
        :class="[
          'w-full rounded-md flex items-center justify-center gap-2 transition-colors text-sm font-bold p-3',
          theme.grayscale
            ? 'bg-white text-from hover:bg-neutral-300'
            : 'bg-main text-mainText hover:bg-mainHover',
        ]"
        @click="setForm()"
      >
        <Plus class="size-4 min-w-4" />
        <span>Adicionar</span>
      </button>
    </div>

    <section class="flex-1 flex flex-col gap-4 overflow-hidden">
      <div class="flex items-start justify-between gap-4 shrink-0">
        <div v-if="editing" class="space-y-1 min-w-0">
          <span
            :class="[
              'text-xs uppercase tracking-widest font-bold',
              theme.grayscale ? 'text-white/40' : 'text-main',
            ]"
          >
            {{ form.Id ? `PRESET #${String(form.Id).padStart(3, "0")}` : "NOVO PRESET" }}
          </span>
          <h2 class="text-2xl font-semibold truncate">
            {{ form.Id ? form.Name : "Criar preset de entregas" }}
          </h2>
          <p class="text-white/40 text-sm">
            No mundo: <b>E</b> marca, <b>BACKSPACE</b> desfaz, <b>ENTER</b> conclui, <b>F</b>
            cancela.
          </p>
        </div>
        <div v-else />

        <ScreenTabs />
      </div>

      <Transition name="fade-fast" mode="out-in">
        <div v-if="editing" :key="formKey" class="flex-1 flex flex-col gap-4 overflow-hidden">
          <div class="grid grid-cols-3 gap-3 shrink-0">
            <Input v-model="form.Name" label="Nome do preset" placeholder="Padrão" />
            <button
              type="button"
              class="py-3 px-4 rounded-md text-sm font-bold ring-1 transition-colors text-white/75 bg-white/5 ring-white/10 hover:bg-white/10 hover:text-white"
              @click="capture(true)"
            >
              Adicionar pontos no mundo
            </button>
            <button
              type="button"
              class="py-3 px-4 rounded-md text-sm font-bold ring-1 transition-colors text-white/50 bg-white/5 ring-white/10 hover:bg-white/10 hover:text-white/75"
              @click="capture(false)"
            >
              Refazer a lista do zero
            </button>
          </div>

          <p v-if="tooFew" class="text-xs text-amber-400 flex items-center gap-1.5 px-1 shrink-0">
            <Warning class="size-3.5 min-w-3.5" />
            Um preset precisa de pelo menos dois pontos — com um só, o sorteio da próxima entrega
            não teria para onde ir.
          </p>

          <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
            <Empty v-if="form.Coords.length === 0" text="Nenhuma entrega cadastrada." />

            <div v-else class="space-y-1">
              <div
                v-for="(point, index) in form.Coords"
                :key="`${index}-${point.x}-${point.y}`"
                class="flex items-center gap-3 py-2 px-4 rounded-md bg-white/5 ring-1 ring-white/10 text-sm"
              >
                <span class="w-8 text-white/30 font-bold">
                  {{ String(index + 1).padStart(2, "0") }}
                </span>
                <span class="flex-1 min-w-0 truncate text-white/60">
                  {{ Number(point.x).toFixed(2) }}, {{ Number(point.y).toFixed(2) }},
                  {{ Number(point.z).toFixed(2) }}
                </span>
                <ActionButton
                  type="tertiary"
                  :icon="Pin"
                  tooltip="Ir até o ponto"
                  @click="goTo(point)"
                />
                <ActionButton type="destroy" tooltip="Remover ponto" @click="removePoint(index)" />
              </div>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-2">
              <button
                v-if="form.Id"
                type="button"
                v-tooltip="usedBy > 0 ? `${usedBy} serviço(s) usam este preset` : ''"
                class="py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold text-red-500 bg-red-500/10 ring-1 ring-red-500/20 hover:bg-red-500 hover:text-white transition-colors disabled:opacity-50"
                :disabled="usedBy > 0"
                @click="showDelete = true"
              >
                <Trash class="size-4 min-w-4" />
                <span>Excluir</span>
              </button>
              <button
                v-if="form.Id"
                type="button"
                class="py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold ring-1 transition-colors text-white/50 bg-white/5 ring-white/10 hover:bg-white/10 hover:text-white/75"
                @click="duplicate"
              >
                <Copy class="size-4 min-w-4" />
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                :class="[
                  'py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold ring-1 transition-colors disabled:opacity-50',
                  theme.grayscale
                    ? 'text-white bg-white/10 ring-white/20 hover:bg-white hover:text-from'
                    : 'text-main bg-main/10 ring-main/20 hover:bg-main hover:text-mainText',
                ]"
                :disabled="form.Coords.length === 0"
                @click="preview"
              >
                <Eye class="size-4 min-w-4" />
                <span>Ver no mundo</span>
              </button>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold ring-1 transition-colors text-white/50 bg-white/5 ring-white/10 hover:bg-white/10 hover:text-white/75"
                @click="cancel"
              >
                Cancelar
              </button>
              <button
                type="button"
                :class="[
                  'py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold transition disabled:opacity-50',
                  theme.grayscale
                    ? 'bg-white text-from hover:bg-neutral-300'
                    : 'bg-main text-mainText hover:bg-mainHover',
                ]"
                :disabled="saving || !form.Name || tooFew"
                @click="save"
              >
                {{ saving ? "Salvando" : "Salvar" }}
              </button>
            </div>
          </div>
        </div>

        <div v-else class="flex-1">
          <Empty text="Selecione um preset na lista para editar ou crie um novo.">
            <button
              :class="[
                'rounded-md flex items-center justify-center gap-2 transition-colors text-sm font-bold py-2 px-4',
                theme.grayscale
                  ? 'bg-white text-from hover:bg-neutral-300'
                  : 'bg-main text-mainText hover:bg-mainHover',
              ]"
              @click="setForm()"
            >
              <Plus class="size-4 min-w-4" />
              <span>Adicionar</span>
            </button>
          </Empty>
        </div>
      </Transition>
    </section>

    <Dialog
      :show="showDelete"
      title="Excluir preset"
      :icon="Trash"
      confirm-text="Excluir"
      @close="showDelete = false"
      @confirm="confirmRemove"
    >
      <p class="text-sm text-white/60 text-center">
        Excluir "{{ form.Name }}" é permanente. Serviços que usam este preset precisam ser
        apontados para outro antes.
      </p>
    </Dialog>

    <SettingsDialog :show="showSettings" @close="showSettings = false" />
  </div>
</template>
