import { computed, ref } from "vue";
import itemImage from "@utils/itemImage";
import { formatKey } from "@utils/format";

/**
 * Estado reativo de tema. Preenchido por `registerTheme`:
 * - `grayscale` quando a cor principal é dessaturada;
 * - `items`, que é o `vRP.Theme.items` (ListItem) inteiro — o catálogo de itens
 *   do servidor vem de graça no Theme que todo painel já busca, então o
 *   ItemSelect do painel administrativo não precisa de callback próprio.
 */
export const theme = ref({
  grayscale: false,
  items: {},
  currency: "$",
  shadow: true,
});

const getBase = (key) => String(key || "").split("-")[0];

export const getItemDef = (key) => (theme.value.items || {})[getBase(key)] || null;

export const getItemName = (key) => getItemDef(key)?.Name || formatKey(key);

export const getItemImage = (key) => {
  const def = getItemDef(key);
  return def?.Index != null ? itemImage(def.Index) : null;
};

/** Catálogo `[{Item, Name}]` pro ItemSelect — derivado direto de theme.value.items. */
export const itemCatalog = computed(() =>
  Object.entries(theme.value.items || {}).map(([Item, Data]) => ({
    Item,
    Name: Data?.Name || Item,
  })),
);
