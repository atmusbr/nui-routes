import { computed, reactive } from "vue";
import fetchNui from "@utils/fetchNui";
import { notify } from "./notifications";

/**
 * Estado do painel administrativo.
 *
 * `reactive()` de módulo em vez de Pinia: o store da tela do jogador
 * (`stores/settings.js`) é Pinia por herança do projeto original, mas o padrão
 * atual dos painéis é este — sem plugin, sem `useStore()`, importa e usa.
 */
export const admin = reactive({
  isOpen: false,
  screen: "services",

  services: [],
  itemPresets: [],
  coordPresets: [],
  settings: { DeliveryCooldown: 1200, RetentionDays: 7, FlushSeconds: 60 },

  // Rascunho devolvido pelo Lua quando a NUI reabre depois de uma captura no
  // mundo. Sem isso o admin perderia o formulário toda vez que fosse marcar um
  // ponto — e marcar ponto é metade do trabalho nesta tela.
  form: null,

  // Contador, não booleano: dialogs podem abrir por cima de dialogs (adicionar
  // insumo dentro do formulário de preset), e um booleano deixaria o Escape
  // fechar o painel inteiro ao sair do de cima.
  openDialogs: 0,
});

export function pushDialog() {
  admin.openDialogs++;
}

export function popDialog() {
  admin.openDialogs = Math.max(0, admin.openDialogs - 1);
}

/** Tabela Lua vazia serializa como `{}`, não `[]` — todo ponto de entrada passa por aqui. */
export const asArray = (value) => (Array.isArray(value) ? value : []);

export function setData(data) {
  admin.services = asArray(data?.Services);
  admin.itemPresets = asArray(data?.ItemPresets);
  admin.coordPresets = asArray(data?.CoordPresets);
  admin.settings = data?.Settings || admin.settings;
}

/** Mapa id → preset, para as telas resolverem o nome sem varrer a lista. */
export const itemPresetById = computed(() =>
  Object.fromEntries(admin.itemPresets.map((preset) => [preset.Id, preset])),
);

export const coordPresetById = computed(() =>
  Object.fromEntries(admin.coordPresets.map((preset) => [preset.Id, preset])),
);

export const activeRoutes = computed(() =>
  admin.services.reduce((total, service) => total + (service.ActivePlayers || 0), 0),
);

/** Recarrega o payload inteiro sem fechar o painel. */
export async function refresh() {
  const data = await fetchNui("Refresh", {});
  if (data) setData(data);
}

/**
 * Handler comum das mutações. Todo callback de servidor responde
 * `{Success, Message}`, então a mesma função serve para os dezesseis — e a
 * mensagem de erro exibida é sempre a que o Lua escreveu, nunca uma inventada
 * aqui que divergiria da regra real.
 */
export async function mutate(method, body, onSuccess) {
  const response = await fetchNui(method, body);

  if (!response?.Success) {
    notify({
      type: "vermelho",
      title: "Atenção",
      text: response?.Message || "Não foi possível concluir.",
    });
    return null;
  }

  if (response.Message) {
    notify({ type: "verde", title: "Tudo certo", text: response.Message });
  }

  if (onSuccess) await onSuccess(response);

  return response;
}
