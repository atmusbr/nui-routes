<script setup>
/**
 * Serviços — as favelas. Lista à esquerda, formulário à direita.
 *
 * Cada campo aqui existia como literal em shared/shared.lua; quatro deles
 * (Wanted, Experiência, Mínimo, DebugPoly) o código já suportava mas nunca
 * foram preenchidos em nenhuma das 14, porque preencher significava editar
 * arquivo e reiniciar o resource.
 */
import { computed, reactive, ref, watch, onMounted } from "vue";
import {
  admin,
  refresh,
  mutate,
  pushDialog,
  popDialog,
  itemPresetById,
  coordPresetById,
} from "@stores/admin";
import { theme } from "@stores/theme";
import fetchNui from "@utils/fetchNui";
import Container from "./Container.vue";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import Checkbox from "./Checkbox.vue";
import Dropdown from "./Dropdown.vue";
import SearchInput from "./SearchInput.vue";
import Empty from "./Empty.vue";
import ActionButton from "./ActionButton.vue";
import Pin from "@icons/Pin.vue";
import Plus from "@icons/Plus.vue";
import Trash from "@icons/Trash.vue";
import Copy from "@icons/Copy.vue";
import Eye from "@icons/Eye.vue";
import Exchange from "@icons/Exchange.vue";
import ChevronDown from "@icons/ChevronDown.vue";
import Warning from "@icons/Warning.vue";

const MODES = [
  { key: "Init", label: "Cobrar ao iniciar", hint: "O insumo é pago uma vez, quando a rota começa." },
  { key: "Always", label: "Cobrar por entrega", hint: "O custo é debitado a cada coleta." },
  { key: "Never", label: "Não cobrar", hint: "Os insumos são gratuitos." },
];

const blank = () => ({
  Id: null,
  Name: "",
  Label: "",
  Permission: "",
  Enabled: true,
  Route: false,
  Circle: 0.5,
  Mode: "Init",
  Init: null,
  Minimum: 0,
  Wanted: 0,
  Battlepass: 1,
  ExperienceName: "",
  ExperienceAmount: 0,
  PartyBonus: 1.1,
  DebugPoly: false,
  ItemPresetId: admin.itemPresets[0]?.Id ?? 0,
  CoordPresetId: admin.coordPresets[0]?.Id ?? 0,
  Ordering: 0,
  ActivePlayers: 0,
});

const search = ref("");
const selected = ref(null);
const form = reactive(blank());
const saving = ref(false);
const removing = ref(false);

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return admin.services;

  return admin.services.filter(
    (service) =>
      service.Name.toLowerCase().includes(term) ||
      (service.Label || "").toLowerCase().includes(term) ||
      (service.Permission || "").toLowerCase().includes(term),
  );
});

const isNew = computed(() => !form.Id);
const modeHint = computed(() => MODES.find((mode) => mode.key === form.Mode)?.hint || "");

// O nome é a chave de protocolo: renomear com jogador dentro deixa as tabelas em
// memória do servidor apontando para um serviço que não existe mais. O servidor
// recusa; a tela avisa antes de deixar digitar.
const nameLocked = computed(() => !isNew.value && form.ActivePlayers > 0);

function select(service) {
  selected.value = service.Id;
  Object.assign(form, blank(), service);
}

function create() {
  selected.value = null;
  Object.assign(form, blank());
}

async function save() {
  saving.value = true;
  try {
    await mutate("SaveService", { ...form }, async (response) => {
      await refresh();
      if (response.Service) select(response.Service);
    });
  } finally {
    saving.value = false;
  }
}

async function toggle(service) {
  await mutate("ToggleService", { Id: service.Id, Enabled: !service.Enabled }, refresh);
}

async function duplicate(service) {
  await mutate("DuplicateService", { Id: service.Id }, async (response) => {
    await refresh();
    if (response.Service) select(response.Service);
  });
}

async function confirmRemove() {
  await mutate("DeleteService", { Id: form.Id }, async () => {
    removing.value = false;
    await refresh();
    create();
  });
}

async function captureInit() {
  // O Lua fecha a NUI, faz o raycast e reabre com este mesmo objeto de volta —
  // por isso o formulário inteiro vai junto, não só a coordenada.
  await fetchNui("CaptureInit", { ...form });
}

async function goToInit() {
  if (!form.Init) return;
  await fetchNui("GoToPoint", form.Init);
}

async function forceSync() {
  await mutate("ForceSync", { Id: form.Id });
}

const coordCount = computed(() => coordPresetById.value[form.CoordPresetId]?.Count ?? 0);
const itemCount = computed(() => itemPresetById.value[form.ItemPresetId]?.Items?.length ?? 0);

watch(removing, (value) => (value ? pushDialog() : popDialog()));

onMounted(() => {
  // Reabertura pós-captura: o rascunho volta pelo payload e precisa vencer o
  // formulário em branco, senão o admin perde tudo que já tinha digitado.
  if (admin.form && !("Coords" in admin.form)) {
    Object.assign(form, blank(), admin.form);
    selected.value = admin.form.Id ?? null;
    admin.form = null;
    return;
  }

  if (admin.services.length > 0) select(admin.services[0]);
});
</script>

<template>
  <div class="h-full flex gap-6">
    <div class="w-80 shrink-0 flex flex-col gap-3">
      <div class="flex items-center gap-2">
        <SearchInput v-model="search" placeholder="Buscar serviço..." />
        <ActionButton
          type="primary"
          size="md"
          :icon="Plus"
          tooltip="Novo serviço"
          @click="create"
        />
      </div>

      <Container class="flex-1 min-h-0 overflow-y-auto scrollbar-hide">
        <Empty v-if="filtered.length === 0" text="Nenhum serviço encontrado." />

        <button
          v-for="service in filtered"
          :key="service.Id"
          type="button"
          :class="[
            'w-full text-left py-3 px-4 flex items-center gap-3 transition-colors border-b border-white/5 last:border-0',
            selected === service.Id ? 'bg-white/10' : 'hover:bg-white/5',
          ]"
          @click="select(service)"
        >
          <Pin
            :class="[
              'size-4 min-w-4',
              service.Enabled
                ? theme.grayscale
                  ? 'text-white'
                  : 'text-main'
                : 'text-white/20',
            ]"
          />
          <span class="flex-1 min-w-0">
            <span class="block truncate text-sm font-semibold">
              {{ service.Label || service.Name }}
            </span>
            <span class="block truncate text-xs text-white/30">
              {{ service.Permission || "Sem permissão" }}
            </span>
          </span>
          <span
            v-if="service.ActivePlayers > 0"
            v-tooltip="`${service.ActivePlayers} jogador(es) em rota`"
            :class="[
              'text-xs font-bold py-0.5 px-2 rounded shrink-0',
              theme.grayscale ? 'bg-white/15 text-white' : 'bg-main/20 text-main',
            ]"
          >
            {{ service.ActivePlayers }}
          </span>
          <span
            v-else-if="!service.Enabled"
            class="text-[0.65rem] uppercase tracking-widest text-white/25 shrink-0"
          >
            Off
          </span>
        </button>
      </Container>
    </div>

    <Container class="flex-1 min-w-0 flex flex-col">
      <div class="flex items-center gap-3 py-4 px-6 border-b border-white/5 shrink-0">
        <p class="flex-1 font-bold truncate">
          {{ isNew ? "Novo serviço" : form.Label || form.Name }}
        </p>

        <template v-if="!isNew">
          <ActionButton
            :type="form.Enabled ? 'show' : 'primary'"
            :icon="Eye"
            :tooltip="form.Enabled ? 'Desativar serviço' : 'Ativar serviço'"
            @click="toggle(form)"
          />
          <ActionButton
            type="tertiary"
            :icon="Copy"
            tooltip="Duplicar serviço"
            @click="duplicate(form)"
          />
          <ActionButton
            v-if="form.ActivePlayers > 0"
            type="secondary"
            :icon="Exchange"
            tooltip="Aplicar a quem já está em rota"
            @click="forceSync"
          />
          <ActionButton
            type="destroy"
            :icon="Trash"
            tooltip="Excluir serviço"
            :disabled="form.ActivePlayers > 0"
            @click="removing = true"
          />
        </template>
      </div>

      <div class="flex-1 min-h-0 overflow-y-auto scrollbar-hide p-6 space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Input
              v-model="form.Name"
              label="Nome (chave)"
              :disabled="nameLocked"
              placeholder="Barragem"
            />
            <p v-if="nameLocked" class="text-xs text-amber-400 flex items-center gap-1.5 px-1">
              <Warning class="size-3.5 min-w-3.5" />
              Há jogadores em rota — o nome só pode mudar com o serviço vazio.
            </p>
          </div>
          <Input v-model="form.Label" label="Rótulo exibido" placeholder="Barragem" />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <Input
            v-model="form.Permission"
            label="Permissão (grupo)"
            placeholder="Deixe vazio para liberar a todos"
          />
          <Dropdown>
            <template #trigger="{ toggle: open }">
              <Container
                class="relative py-3 px-5 cursor-pointer flex items-center gap-3"
                @click="open"
              >
                <span class="flex-1 min-w-0">
                  <span class="block text-white/50 text-xs">Cobrança dos insumos</span>
                  <span class="block truncate mt-1">
                    {{ MODES.find((mode) => mode.key === form.Mode)?.label }}
                  </span>
                </span>
                <ChevronDown class="size-4 min-w-4 text-white/30" />
              </Container>
            </template>
            <template #content="{ close }">
              <div class="w-72 py-1">
                <button
                  v-for="mode in MODES"
                  :key="mode.key"
                  type="button"
                  class="w-full text-left py-2.5 px-4 hover:bg-white/5 transition-colors"
                  @click="((form.Mode = mode.key), close())"
                >
                  <span class="block text-sm">{{ mode.label }}</span>
                  <span class="block text-xs text-white/30 mt-0.5">{{ mode.hint }}</span>
                </button>
              </div>
            </template>
          </Dropdown>
        </div>

        <p class="text-xs text-white/30 px-1">{{ modeHint }}</p>

        <div class="grid grid-cols-2 gap-3">
          <Dropdown>
            <template #trigger="{ toggle: open }">
              <Container
                class="relative py-3 px-5 cursor-pointer flex items-center gap-3"
                @click="open"
              >
                <span class="flex-1 min-w-0">
                  <span class="block text-white/50 text-xs">Preset de insumos</span>
                  <span class="block truncate mt-1">
                    {{ itemPresetById[form.ItemPresetId]?.Name || "Selecione" }}
                    <span class="text-white/30">· {{ itemCount }} itens</span>
                  </span>
                </span>
                <ChevronDown class="size-4 min-w-4 text-white/30" />
              </Container>
            </template>
            <template #content="{ close }">
              <div class="w-72 py-1 max-h-64 overflow-y-auto scrollbar-hide">
                <button
                  v-for="preset in admin.itemPresets"
                  :key="preset.Id"
                  type="button"
                  class="w-full text-left py-2.5 px-4 hover:bg-white/5 transition-colors flex items-center gap-2"
                  @click="((form.ItemPresetId = preset.Id), close())"
                >
                  <span class="flex-1 truncate text-sm">{{ preset.Name }}</span>
                  <span class="text-xs text-white/30">{{ preset.Items?.length ?? 0 }}</span>
                </button>
              </div>
            </template>
          </Dropdown>

          <Dropdown>
            <template #trigger="{ toggle: open }">
              <Container
                class="relative py-3 px-5 cursor-pointer flex items-center gap-3"
                @click="open"
              >
                <span class="flex-1 min-w-0">
                  <span class="block text-white/50 text-xs">Preset de entregas</span>
                  <span class="block truncate mt-1">
                    {{ coordPresetById[form.CoordPresetId]?.Name || "Selecione" }}
                    <span class="text-white/30">· {{ coordCount }} pontos</span>
                  </span>
                </span>
                <ChevronDown class="size-4 min-w-4 text-white/30" />
              </Container>
            </template>
            <template #content="{ close }">
              <div class="w-72 py-1 max-h-64 overflow-y-auto scrollbar-hide">
                <button
                  v-for="preset in admin.coordPresets"
                  :key="preset.Id"
                  type="button"
                  class="w-full text-left py-2.5 px-4 hover:bg-white/5 transition-colors flex items-center gap-2"
                  @click="((form.CoordPresetId = preset.Id), close())"
                >
                  <span class="flex-1 truncate text-sm">{{ preset.Name }}</span>
                  <span class="text-xs text-white/30">{{ preset.Count }}</span>
                </button>
              </div>
            </template>
          </Dropdown>
        </div>

        <Container class="p-4 flex items-center gap-4">
          <div class="flex-1 min-w-0">
            <p class="text-xs text-white/50">Ponto de início</p>
            <p class="text-sm mt-1 truncate">
              <span v-if="form.Init">
                {{ form.Init.x?.toFixed(2) }}, {{ form.Init.y?.toFixed(2) }},
                {{ form.Init.z?.toFixed(2) }}
              </span>
              <span v-else class="text-white/30">Nenhuma posição capturada</span>
            </p>
          </div>
          <button
            type="button"
            class="py-2 px-4 rounded-md text-sm bg-white/10 hover:bg-white/20 transition-colors"
            @click="captureInit"
          >
            Capturar posição
          </button>
          <ActionButton
            type="tertiary"
            :icon="Pin"
            tooltip="Ir até o local"
            :disabled="!form.Init"
            @click="goToInit"
          />
        </Container>

        <div class="grid grid-cols-4 gap-3">
          <Input
            v-model="form.Circle"
            label="Raio do ponto"
            number
            step="0.1"
            :number-min="0.1"
            :number-max="25"
          />
          <Input
            v-model="form.Minimum"
            label="Mínimo de insumos"
            number
            step="1"
            :number-min="0"
          />
          <Input v-model="form.Battlepass" label="Battlepass" number step="1" :number-min="0" />
          <Input
            v-model="form.Wanted"
            label="Procurado (s)"
            number
            step="1"
            :number-min="0"
          />
        </div>

        <div class="grid grid-cols-4 gap-3">
          <Input v-model="form.ExperienceName" label="Experiência" placeholder="Lumberman" />
          <Input
            v-model="form.ExperienceAmount"
            label="Qtd. de experiência"
            number
            step="1"
            :number-min="0"
          />
          <Input
            v-model="form.PartyBonus"
            label="Bônus de grupo"
            number
            step="0.05"
            :number-min="1"
          />
          <Input v-model="form.Ordering" label="Ordem na lista" number step="1" :number-min="0" />
        </div>

        <p class="text-xs text-white/30 px-1">
          Zero desliga o mínimo de insumos, o battlepass, o tempo de procurado e a experiência. O
          bônus de grupo multiplica itens, experiência e battlepass de quem estiver em party.
        </p>

        <div class="grid grid-cols-3 gap-3">
          <Checkbox v-model="form.Enabled" label="Serviço ativo" />
          <Checkbox v-model="form.Route" label="Entregas em sequência" />
          <Checkbox v-model="form.DebugPoly" label="Mostrar área do ponto" />
        </div>
      </div>

      <div class="p-6 pt-0 shrink-0">
        <button
          type="button"
          :class="[
            'w-full rounded-lg py-3 transition-colors font-medium',
            theme.grayscale
              ? 'bg-white text-from hover:bg-neutral-300 disabled:bg-white/50'
              : 'bg-main hover:bg-mainHover text-mainText disabled:bg-main/50',
          ]"
          :disabled="saving || !form.Name || !form.Init"
          @click="save"
        >
          {{ isNew ? "Criar serviço" : "Salvar alterações" }}
        </button>
      </div>
    </Container>

    <Dialog
      :show="removing"
      title="Excluir serviço"
      :icon="Trash"
      confirm-text="Excluir"
      @close="removing = false"
      @confirm="confirmRemove"
    >
      <p class="text-sm text-white/60 text-center">
        Excluir <b>{{ form.Label || form.Name }}</b> remove o ponto do mapa para todos, na hora. O
        histórico de entregas é preservado — ele guarda o nome do serviço, não a referência.
      </p>
    </Dialog>
  </div>
</template>
