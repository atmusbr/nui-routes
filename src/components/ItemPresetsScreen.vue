<script setup>
/**
 * Presets de insumos — a lista de itens que uma favela sorteia.
 *
 * Tabela editável inline, não um dialog por linha: o preset padrão tem 24 itens
 * e abrir/fechar um dialog para cada preço seria inutilizável.
 *
 * `Chance` é PESO RELATIVO, não porcentagem — vRP.RandPercentage sorteia dentro
 * da soma dos pesos. A coluna "efetiva" existe porque isso não é dedutível
 * olhando o número: com dois itens de peso 100, cada um vale 50%.
 */
import { computed, reactive, ref, watch, onMounted } from "vue";
import { admin, refresh, mutate, pushDialog, popDialog, asArray } from "@stores/admin";
import { theme, itemCatalog, getItemName, getItemImage } from "@stores/theme";
import { formatNumber } from "@utils/format";
import SidebarHeader from "./SidebarHeader.vue";
import ScreenTabs from "./ScreenTabs.vue";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import ItemSelect from "./ItemSelect.vue";
import SearchInput from "./SearchInput.vue";
import Empty from "./Empty.vue";
import ActionButton from "./ActionButton.vue";
import SettingsDialog from "./SettingsDialog.vue";
import Plus from "@icons/Plus.vue";
import Trash from "@icons/Trash.vue";
import Copy from "@icons/Copy.vue";

const blank = () => ({ Id: null, Name: "", Items: [] });

const selectedId = ref();
const editing = ref(false);
const form = reactive(blank());
const formKey = ref(0);
const search = ref("");
const adding = ref("");
const saving = ref(false);
const showDelete = ref(false);
const showSettings = ref(false);

const totalChance = computed(() =>
  form.Items.reduce((sum, item) => sum + (Number(item.Chance) || 0), 0),
);

const totalPrice = computed(() =>
  form.Items.reduce((sum, item) => sum + (Number(item.Price) || 0), 0),
);

// Índice original preservado antes do filtro: sem isso, remover uma linha com a
// busca ativa apagaria o item errado.
const visibleItems = computed(() => {
  const term = search.value.trim().toLowerCase();
  const indexed = form.Items.map((item, index) => ({ item, index }));

  if (!term) return indexed;

  return indexed.filter(
    ({ item }) =>
      item.Item.toLowerCase().includes(term) ||
      getItemName(item.Item).toLowerCase().includes(term),
  );
});

/** Catálogo sem o que já está no preset — repetir item não faz sentido no sorteio. */
const availableCatalog = computed(() => {
  const used = new Set(form.Items.map((item) => item.Item));
  return itemCatalog.value.filter((entry) => !used.has(entry.Item));
});

const usedBy = computed(
  () => admin.itemPresets.find((preset) => preset.Id === form.Id)?.UsedBy ?? 0,
);

function setForm(value) {
  // asArray e não `|| []`: uma lista vazia vinda do Lua chega como `{}`, que é
  // truthy — o fallback nunca dispararia e o .map estouraria.
  Object.assign(form, blank(), value || {}, {
    Items: asArray(value?.Items).map((item) => ({ ...item })),
  });
  selectedId.value = value?.Id ?? undefined;
  editing.value = true;
  formKey.value++;
  search.value = "";
}

function cancel() {
  Object.assign(form, blank());
  selectedId.value = undefined;
  editing.value = false;
  search.value = "";
}

function addItem(key) {
  if (!key) return;

  form.Items.unshift({ Item: key, Chance: 100, Min: 1, Max: 1, Price: 0 });
  adding.value = "";
  search.value = "";
}

function removeItem(index) {
  form.Items.splice(index, 1);
}

function effective(item) {
  if (totalChance.value <= 0) return 0;
  return ((Number(item.Chance) || 0) / totalChance.value) * 100;
}

async function save() {
  saving.value = true;
  try {
    await mutate("SaveItemPreset", { ...form }, async (response) => {
      await refresh();
      if (response.Preset) setForm(response.Preset);
    });
  } finally {
    saving.value = false;
  }
}

async function duplicate() {
  await mutate("DuplicateItemPreset", { Id: form.Id }, async (response) => {
    await refresh();
    if (response.Preset) setForm(response.Preset);
  });
}

async function confirmRemove() {
  await mutate("DeleteItemPreset", { Id: form.Id }, async () => {
    showDelete.value = false;
    await refresh();
    cancel();
  });
}

watch(showDelete, (value) => (value ? pushDialog() : popDialog()));

onMounted(() => {
  if (admin.itemPresets.length > 0) setForm(admin.itemPresets[0]);
});
</script>

<template>
  <div class="size-full flex items-stretch gap-10">
    <div class="w-80 min-w-80 flex flex-col gap-4">
      <SidebarHeader @settings="showSettings = true" />

      <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
        <Empty v-if="admin.itemPresets.length === 0" text="Nenhum preset cadastrado ainda." />
        <div v-else class="space-y-2">
          <button
            v-for="preset in admin.itemPresets"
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
                {{ preset.Items?.length ?? 0 }} insumos · {{ preset.UsedBy }} serviço(s)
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
            {{ form.Id ? form.Name : "Criar preset de insumos" }}
          </h2>
          <p class="text-white/40 text-sm">
            O peso define a fatia de cada item no sorteio; o preço é o que o coletor paga por ele.
          </p>
        </div>
        <div v-else />

        <ScreenTabs />
      </div>

      <Transition name="fade-fast" mode="out-in">
        <div v-if="editing" :key="formKey" class="flex-1 flex flex-col gap-4 overflow-hidden">
          <div class="grid grid-cols-3 gap-3 shrink-0">
            <Input v-model="form.Name" label="Nome do preset" placeholder="Padrão" />
            <SearchInput v-model="search" placeholder="Filtrar insumos..." />
            <ItemSelect
              v-model="adding"
              :catalog="availableCatalog"
              placeholder="Adicionar insumo..."
              @update:model-value="addItem"
            />
          </div>

          <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
            <div
              class="flex items-center gap-3 pb-2 text-xs uppercase tracking-widest font-bold text-white/40"
            >
              <span class="w-10"></span>
              <span class="flex-1">Insumo</span>
              <span v-tooltip="'Peso relativo no sorteio'" class="w-20 text-right">Peso</span>
              <span v-tooltip="'Chance real dentro deste preset'" class="w-16 text-right">
                Efetiva
              </span>
              <span class="w-20 text-right">Mín</span>
              <span class="w-20 text-right">Máx</span>
              <span class="w-24 text-right">Preço</span>
              <span class="w-7"></span>
            </div>

            <Empty v-if="visibleItems.length === 0" text="Nenhum insumo neste preset." />

            <div v-else class="space-y-1">
              <div
                v-for="{ item, index } in visibleItems"
                :key="item.Item"
                class="flex items-center gap-3 py-1.5 px-2 rounded-md bg-white/5 ring-1 ring-white/10"
              >
                <span
                  class="size-10 min-w-10 rounded-md bg-white/5 bg-contain bg-center bg-no-repeat"
                  :style="{ backgroundImage: `url(${getItemImage(item.Item)})` }"
                />

                <span class="flex-1 min-w-0">
                  <p class="truncate text-sm font-semibold">{{ getItemName(item.Item) }}</p>
                  <p class="truncate text-xs text-white/40">{{ item.Item }}</p>
                </span>

                <div class="w-20"><Input v-model="item.Chance" number step="1" compact /></div>
                <span class="w-16 text-right text-xs text-white/40">
                  {{ effective(item).toFixed(1) }}%
                </span>
                <div class="w-20"><Input v-model="item.Min" number step="1" compact /></div>
                <div class="w-20"><Input v-model="item.Max" number step="1" compact /></div>
                <div class="w-24"><Input v-model="item.Price" number step="1" compact /></div>

                <ActionButton
                  type="destroy"
                  tooltip="Remover insumo"
                  @click="removeItem(index)"
                />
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

              <p class="text-xs text-white/40 pl-2">
                {{ form.Items.length }} insumos · peso total {{ formatNumber(totalChance) }} ·
                marcar tudo custa {{ theme.currency }} {{ formatNumber(totalPrice) }}
              </p>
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
                :disabled="saving || !form.Name || form.Items.length === 0"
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
