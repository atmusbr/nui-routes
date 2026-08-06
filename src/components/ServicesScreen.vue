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
import SidebarHeader from "./SidebarHeader.vue";
import ScreenTabs from "./ScreenTabs.vue";
import Container from "./Container.vue";
import Dialog from "./Dialog.vue";
import Input from "./Input.vue";
import Checkbox from "./Checkbox.vue";
import Dropdown from "./Dropdown.vue";
import SearchInput from "./SearchInput.vue";
import Empty from "./Empty.vue";
import ActionButton from "./ActionButton.vue";
import SettingsDialog from "./SettingsDialog.vue";
import Pin from "@icons/Pin.vue";
import Plus from "@icons/Plus.vue";
import Trash from "@icons/Trash.vue";
import Copy from "@icons/Copy.vue";
import Exchange from "@icons/Exchange.vue";
import ChevronDown from "@icons/ChevronDown.vue";
import Warning from "@icons/Warning.vue";

const MODES = [
  { key: "Init", label: "Cobrar ao iniciar", hint: "Os insumos são pagos uma vez, quando a rota começa." },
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
const selectedId = ref();
const editing = ref(false);
const form = reactive(blank());
const formKey = ref(0);
const saving = ref(false);
const showDelete = ref(false);
const showSettings = ref(false);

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

const modeHint = computed(() => MODES.find((mode) => mode.key === form.Mode)?.hint || "");
const coordCount = computed(() => coordPresetById.value[form.CoordPresetId]?.Count ?? 0);
const itemCount = computed(() => itemPresetById.value[form.ItemPresetId]?.Items?.length ?? 0);

// O nome é a chave de protocolo: renomear com jogador dentro deixa as tabelas em
// memória do servidor apontando para um serviço que não existe mais. O servidor
// recusa; a tela avisa antes de deixar digitar.
const nameLocked = computed(() => !!form.Id && form.ActivePlayers > 0);

function setForm(value) {
  Object.assign(form, blank(), value || {});
  selectedId.value = value?.Id ?? undefined;
  editing.value = true;
  formKey.value++;
}

function cancel() {
  Object.assign(form, blank());
  selectedId.value = undefined;
  editing.value = false;
}

async function save() {
  saving.value = true;
  try {
    await mutate("SaveService", { ...form }, async (response) => {
      await refresh();
      if (response.Service) setForm(response.Service);
    });
  } finally {
    saving.value = false;
  }
}

async function toggle() {
  await mutate("ToggleService", { Id: form.Id, Enabled: !form.Enabled }, async (response) => {
    await refresh();
    if (response.Service) setForm(response.Service);
  });
}

async function duplicate() {
  await mutate("DuplicateService", { Id: form.Id }, async (response) => {
    await refresh();
    if (response.Service) setForm(response.Service);
  });
}

async function confirmRemove() {
  await mutate("DeleteService", { Id: form.Id }, async () => {
    showDelete.value = false;
    await refresh();
    cancel();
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

watch(showDelete, (value) => (value ? pushDialog() : popDialog()));

onMounted(() => {
  // Reabertura pós-captura: o rascunho volta pelo payload e precisa vencer o
  // formulário em branco, senão o admin perde tudo que já tinha digitado.
  if (admin.form && !("Coords" in admin.form)) {
    setForm(admin.form);
    admin.form = null;
    return;
  }

  if (admin.services.length > 0) setForm(admin.services[0]);
});
</script>

<template>
  <div class="size-full flex items-stretch gap-10">
    <div class="w-80 min-w-80 flex flex-col gap-4">
      <SidebarHeader @settings="showSettings = true" />

      <SearchInput v-model="search" placeholder="Buscar serviço..." />

      <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide">
        <Empty v-if="filtered.length === 0" text="Nenhum serviço encontrado." />
        <div v-else class="space-y-2">
          <button
            v-for="service in filtered"
            :key="service.Id"
            type="button"
            :class="[
              'w-full flex items-center gap-3 py-3 px-4 rounded-md text-left ring-1 transition',
              selectedId === service.Id
                ? theme.grayscale
                  ? 'bg-white text-from'
                  : 'bg-main text-mainText'
                : 'bg-white/5 ring-white/10 hover:bg-white/10',
            ]"
            :disabled="selectedId === service.Id"
            @click="setForm(service)"
          >
            <span class="min-w-0 flex-1 flex flex-col gap-0.5">
              <p class="truncate">{{ service.Label || service.Name }}</p>
              <p class="text-xs opacity-50 truncate">
                {{ service.Permission || "Sem permissão" }} ·
                {{ itemPresetById[service.ItemPresetId]?.Name || "—" }}
              </p>
            </span>
            <span
              v-if="service.ActivePlayers > 0"
              v-tooltip="`${service.ActivePlayers} jogador(es) em rota`"
              class="text-xs font-bold opacity-75 shrink-0"
            >
              {{ service.ActivePlayers }}
            </span>
            <span
              :class="[
                'size-2 min-w-2 rounded-full',
                service.Enabled ? 'bg-emerald-400' : 'bg-red-500',
              ]"
            />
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
            {{ form.Id ? `SERVIÇO #${String(form.Id).padStart(3, "0")}` : "NOVO SERVIÇO" }}
          </span>
          <h2 class="text-2xl font-semibold truncate">
            {{ form.Id ? form.Label || form.Name : "Criar serviço" }}
          </h2>
          <p class="text-white/40 text-sm">
            Ponto de início, quem pode coletar e o que a rota rende.
          </p>
        </div>
        <div v-else />

        <ScreenTabs />
      </div>

      <Transition name="fade-fast" mode="out-in">
        <div v-if="editing" :key="formKey" class="flex-1 flex flex-col gap-4 overflow-hidden">
          <div class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide space-y-4">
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
                  Há jogadores em rota — o nome só muda com o serviço vazio.
                </p>
              </div>
              <Input v-model="form.Label" label="Rótulo exibido" placeholder="Barragem" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <Input
                v-model="form.Permission"
                label="Permissão (grupo)"
                placeholder="Vazio libera a todos"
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

            <p class="text-xs text-white/40 px-1">{{ modeHint }}</p>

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
                    {{ Number(form.Init.x).toFixed(2) }}, {{ Number(form.Init.y).toFixed(2) }},
                    {{ Number(form.Init.z).toFixed(2) }}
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
              <Input v-model="form.Minimum" label="Mínimo de insumos" number step="1" :number-min="0" />
              <Input v-model="form.Battlepass" label="Battlepass" number step="1" :number-min="0" />
              <Input v-model="form.Wanted" label="Procurado (s)" number step="1" :number-min="0" />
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

            <p class="text-xs text-white/40 px-1">
              Zero desliga o mínimo de insumos, o battlepass, o tempo de procurado e a experiência.
              O bônus de grupo multiplica itens, experiência e battlepass de quem estiver em party.
            </p>

            <div class="grid grid-cols-3 gap-3">
              <Checkbox v-model="form.Enabled" label="Serviço ativo" />
              <Checkbox v-model="form.Route" label="Entregas em sequência" />
              <Checkbox v-model="form.DebugPoly" label="Mostrar área do ponto" />
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-2">
              <button
                v-if="form.Id"
                type="button"
                class="py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold text-red-500 bg-red-500/10 ring-1 ring-red-500/20 hover:bg-red-500 hover:text-white transition-colors disabled:opacity-50"
                :disabled="form.ActivePlayers > 0"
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
                v-if="form.Id && form.ActivePlayers > 0"
                type="button"
                v-tooltip="'Reaplica o serviço a quem já está em rota — use depois de corrigir uma coordenada'"
                :class="[
                  'py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold ring-1 transition-colors',
                  theme.grayscale
                    ? 'text-white bg-white/10 ring-white/20 hover:bg-white hover:text-from'
                    : 'text-main bg-main/10 ring-main/20 hover:bg-main hover:text-mainText',
                ]"
                @click="forceSync"
              >
                <Exchange class="size-4 min-w-4" />
                <span>Sincronizar</span>
              </button>
            </div>

            <div class="flex items-center gap-2">
              <button
                v-if="form.Id"
                type="button"
                class="py-3 px-4 rounded-md flex items-center gap-2 text-sm font-bold ring-1 transition-colors text-white/50 bg-white/5 ring-white/10 hover:bg-white/10 hover:text-white/75"
                @click="toggle"
              >
                {{ form.Enabled ? "Desativar" : "Ativar" }}
              </button>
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
                :disabled="saving || !form.Name || !form.Init"
                @click="save"
              >
                {{ saving ? "Salvando" : "Salvar" }}
              </button>
            </div>
          </div>
        </div>

        <div v-else class="flex-1">
          <Empty text="Selecione um serviço na lista para editar ou crie um novo.">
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
      title="Excluir serviço"
      :icon="Trash"
      confirm-text="Excluir"
      @close="showDelete = false"
      @confirm="confirmRemove"
    >
      <p class="text-sm text-white/60 text-center">
        Excluir "{{ form.Label || form.Name }}" remove o ponto do mapa para todos, na hora. O
        histórico de entregas é preservado — ele guarda o nome do serviço, não a referência.
      </p>
    </Dialog>

    <SettingsDialog :show="showSettings" @close="showSettings = false" />
  </div>
</template>
