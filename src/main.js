import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import isBrowser from "@utils/isBrowser";
import "./style.css";

async function bootstrap() {
  if (import.meta.env.DEV && isBrowser()) {
    await import("./mock/browser");
  }
  createApp(App).use(createPinia()).mount("#app");
}

bootstrap();
