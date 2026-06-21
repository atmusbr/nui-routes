import { defineStore } from "pinia";
import fetchNui from "@utils/fetchNui";

/** Estado da seleção de insumos de uma rota (nome, itens, custo, tema). */
export const useSettingsStore = defineStore("settings", {
  state: () => ({
    display: false,
    active: false,
    name: "",
    items: [],
    grayscale: false,
    currency: "$",
    shadow: true,
    theme: {
      main: "88 101 242",
      from: "2 3 18",
      to: "3 5 31",
      accept: {
        letter: "255 255 255",
        background: "63 164 102",
        "background-hover": "50 131 81",
      },
      reject: {
        letter: "255 255 255",
        background: "173 68 67",
        "background-hover": "138 54 53",
      },
    },
  }),
  getters: {
    /** Achata `theme` em variáveis CSS (`--main`, `--accept-background-hover`…). */
    styles() {
      const flatten = (obj, prefix = "") => {
        const out = {};
        for (const key in obj) {
          if (!obj.hasOwnProperty(key)) continue;
          const name = prefix ? `${prefix}-${key}` : `--${key}`;
          if ("object" === typeof obj[key])
            Object.assign(out, flatten(obj[key], name));
          else out[name] = obj[key];
        }
        return out;
      };
      return flatten(this.theme);
    },
    /** Índices (1-based) dos itens marcados como ativos. */
    activeItems() {
      return this.items
        .map((item, index) => (item.Active ? index + 1 : null))
        .filter((v) => null !== v);
    },
    /** Custo total dos itens ativos. */
    price() {
      let total = 0;
      for (const [index, item] of this.items.entries())
        if (this.activeItems.includes(index + 1)) total += item.Price;
      return total;
    },
  },
  actions: {
    async start() {
      this.active = await fetchNui("Start", {
        Name: this.name,
        Items: this.activeItems,
      });
    },
    async finish() {
      this.active = await fetchNui("Finish");
      for (const item of this.items) item.Active = false;
    },
    close() {
      fetchNui("Close");
      this.display = false;
    },
  },
});
