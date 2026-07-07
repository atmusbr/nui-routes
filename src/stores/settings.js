import { defineStore } from "pinia";
import fetchNui from "@utils/fetchNui";

/** Estado da seleção de insumos de uma rota (nome, itens, custo, tema). */
export const useSettingsStore = defineStore("settings", {
  state: () => ({
    display: false,
    active: false,
    name: "",
    items: []
  }),
  getters: {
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
