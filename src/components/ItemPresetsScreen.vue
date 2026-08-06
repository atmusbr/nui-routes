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
import Container from "./Container.vue";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import ItemSelect from "./ItemSelect.vue";
import SearchInput from "./SearchInput.vue";
import Empty from "./Empty.vue";
import ActionButton from "./ActionButton.vue";
import Stock from "@icons/Stock.vue";
import Plus from "@icons/Plus.vue";
import Trash from "@icons/Trash.vue";
import Copy from "@icons/Copy.vue";

const blank = () => ({ Id: null, Name: "", Items: [] });

const selected = ref(null);
const form = reactive(blank());
const search = ref("");
const adding = ref("");
const saving = ref(false);
const removing = ref(false);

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

const isNew = computed(() => !form.Id);
const usedBy = computed(
  () => admin.itemPresets.find((preset) => preset.Id === form.Id)?.UsedBy ?? 0,
);

function select(preset) {
  selected.value = preset.Id;
  // asArray e não `|| []`: uma lista vazia vinda do Lua chega como `{}`, que é
  // truthy — o fallback nunca dispararia e o .map estouraria.
  Object.assign(form, {
    Id: preset.Id,
    Name: preset.Name,
    Items: asArray(preset.Items).map((item) => ({ ...item })),
  });
  search.value = "";
}

function create() {
  selected.value = null;
  Object.assign(form, blank());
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
      if (response.Preset) select(response.Preset);
    });
  } finally {
    saving.value = false;
  }
}

async function duplicate() {
  await mutate("DuplicateItemPreset", { Id: form.Id }, async (response) => {
    await refresh();
    if (response.Preset) select(response.Preset);
  });
}

async function confirmRemove() {
  await mutate("DeleteItemPreset", { Id: form.Id }, async () => {
    removing.value = false;
    await refresh();
    create();
  });
}

watch(removing, (value) => (value ? pushDialog() : popDialog()));

onMounted(() => {
  if (admin.itemPresets.length > 0) select(admin.itemPresets[0]);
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
        <Empty v-if="admin.itemPresets.length === 0" text="Nenhum preset." />

        <button
          v-for="preset in admin.itemPresets"
          :key="preset.Id"
          type="button"
          :class="[
            'w-full text-left py-3 px-4 flex items-center gap-3 transition-colors border-b border-white/5 last:border-0',
            selected === preset.Id ? 'bg-white/10' : 'hover:bg-white/5',
          ]"
          @click="select(preset)"
        >
          <Stock
            :class="['size-4 min-w-4', theme.grayscale ? 'text-white/60' : 'text-main']"
          />
          <span class="flex-1 min-w-0">
            <span class="block truncate text-sm font-semibold">{{ preset.Name }}</span>
            <span class="block truncate text-xs text-white/30">
              {{ preset.Items?.length ?? 0 }} insumos · {{ preset.UsedBy }} serviço(s)
            </span>
          </span>
        </button>
      </Container>
    </div>

    <Container class="flex-1 min-w-0 flex flex-col">
      <div class="flex items-center gap-3 py-4 px-6 border-b border-white/5 shrink-0">
        <p class="flex-1 font-bold truncate">{{ isNew ? "Novo preset" : form.Name }}</p>

        <template v-if="!isNew">
          <ActionButton type="tertiary" :icon="Copy" tooltip="Duplicar preset" @click="duplicate" />
          <ActionButton
            type="destroy"
            :icon="Trash"
            :tooltip="
              usedBy > 0 ? `${usedBy} serviço(s) usam este preset` : 'Excluir preset'
            "
            :disabled="usedBy > 0"
            @click="removing = true"
          />
        </template>
      </div>

      <div class="p-6 pb-4 space-y-3 shrink-0">
        <Input v-model="form.Name" label="Nome do preset" placeholder="Padrão" />

        <div class="flex items-center gap-3">
          <div class="flex-1">
            <SearchInput v-model="search" placeholder="Filtrar insumos do preset..." />
          </div>
          <div class="w-72">
            <ItemSelect
              v-model="adding"
              :catalog="availableCatalog"
              placeholder="Adicionar insumo..."
              compact
              @update:model-value="addItem"
            />
          </div>
        </div>
      </div>

      <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide px-6">
        <div
          class="flex items-center gap-3 pb-2 text-xs uppercase tracking-widest font-bold text-white/40"
        >
          <span class="w-8"></span>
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

        <div
          v-for="{ item, index } in visibleItems"
          :key="item.Item"
          class="flex items-center gap-3 py-1.5 border-b border-white/5 last:border-0"
        >
          <div
            class="size-8 min-w-8 bg-contain bg-center bg-no-repeat"
            :style="{ backgroundImage: `url(${getItemImage(item.Item)})` }"
          ></div>

          <span class="flex-1 min-w-0">
            <span class="block truncate text-sm">{{ getItemName(item.Item) }}</span>
            <span class="block truncate text-xs text-white/30">{{ item.Item }}</span>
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
            :icon="Trash"
            tooltip="Remover insumo"
            @click="removeItem(index)"
          />
        </div>
      </div>

      <div class="p-6 pt-4 shrink-0 space-y-3">
        <div class="flex items-center gap-6 text-xs text-white/40">
          <span>{{ form.Items.length }} insumos</span>
          <span>Peso total: {{ formatNumber(totalChance) }}</span>
          <span>
            Custo de marcar tudo: {{ theme.currency }} {{ formatNumber(totalPrice) }}
          </span>
        </div>

        <button
          type="button"
          :class="[
            'w-full rounded-lg py-3 transition-colors font-medium',
            theme.grayscale
              ? 'bg-white text-from hover:bg-neutral-300 disabled:bg-white/50'
              : 'bg-main hover:bg-mainHover text-mainText disabled:bg-main/50',
          ]"
          :disabled="saving || !form.Name || form.Items.length === 0"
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
