import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import isBrowser from "@utils/isBrowser";
import { maska } from "@directives/maska";
import tooltip from "@directives/tooltip";
import "./style.css";

async function bootstrap() {
  if (import.meta.env.DEV && isBrowser()) {
    await import("./mock/browser");
  }

  // `tooltip` é obrigatória, não enfeite: ActionButton e as telas do painel usam
  // v-tooltip direto, e sem o registro global o Vue derruba o componente inteiro.
  createApp(App)
    .use(createPinia())
    .directive("maska", maska)
    .directive("tooltip", tooltip)
    .mount("#app");
}

bootstrap();
