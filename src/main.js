import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import isBrowser from "@utils/isBrowser";
import "./style.css";

async function bootstrap() {
  // Só em dev e fora do CEF: ativa o mock de NUI ANTES do mount, garantindo o
  // patch do axios pronto antes do registerTheme no onMounted. Import dinâmico
  // dentro do branch → em produção o mock nem entra no grafo do bundle.
  if (import.meta.env.DEV && isBrowser()) {
    await import("./mock/browser");
  }
  createApp(App).use(createPinia()).mount("#app");
}

bootstrap();
