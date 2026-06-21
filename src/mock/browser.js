/**
 * Mock de ambiente NUI (FiveM) para rodar a interface no navegador durante o
 * dev. Fora do jogo não existe `GetParentResourceName`, as chamadas NUI
 * (`https://<resource>/<callback>`) não resolvem e o client nunca dispara os
 * `SendNUIMessage`. Este módulo simula tudo isso.
 *
 * Particularidade do projeto: o `fetchNui` usa **axios** (não `window.fetch`).
 * No browser o axios cai no adapter XHR, então o mock substitui
 * `axios.defaults.adapter` para interceptar as URLs NUI. O tema real ainda é
 * buscado no CDN via `window.fetch`.
 *
 * Todo o corpo fica atrás de `import.meta.env.DEV && isBrowser()`: em produção
 * (`vite build`) vira código morto e some do bundle, e dentro do CEF do FiveM
 * (`isBrowser()` falso) não ativa.
 */
import axios from "axios";
import isBrowser from "@utils/isBrowser";

if (import.meta.env.DEV && isBrowser()) {
  const RESOURCE = "routes";
  const THEME_URL = "https://atmusbr.github.io/theme.json";
  const BACKGROUND_URL = "https://atmusbr.github.io/background-blur.jpg";
  const FAVICON_URL = "https://atmusbr.github.io/favicon.png";

  // 1) Stub do resource name (usado por fetchNui/registerTheme).
  if (typeof window.GetParentResourceName !== "function") {
    window.GetParentResourceName = () => RESOURCE;
  }

  // 2) Intercepta as chamadas NUI no nível do axios.
  const realFetch = window.fetch.bind(window);
  let themeCache = null;

  const getTheme = async () => {
    if (themeCache) return themeCache;
    try {
      const res = await realFetch(THEME_URL);
      themeCache = await res.json();
    } catch (err) {
      console.warn("[mock] falha ao buscar theme.json, usando defaults", err);
      themeCache = {};
    }
    return themeCache;
  };

  const callbacks = {
    Theme: () => getTheme(),
    Start: (body) => {
      console.log("[mock] Start", body);
      return true; // rota iniciada → settings.active
    },
    Finish: () => {
      console.log("[mock] Finish");
      return false; // rota encerrada
    },
    Close: () => {
      console.log("[mock] Close");
      return {};
    },
  };

  const NUI_URL = /^https?:\/\/(?:routes|vrp|nui-fallback)\/(.+)$/;
  const realAdapter = axios.defaults.adapter;

  axios.defaults.adapter = async (config) => {
    const url = config.url ?? "";
    const match = NUI_URL.exec(url);
    if (!match) return realAdapter(config); // qualquer outra request → axios real

    const method = match[1];
    let body = {};
    try {
      if (config.data) body = JSON.parse(config.data);
    } catch {
      /* corpo não-JSON, ignora */
    }
    const handler = callbacks[method];
    const data = handler ? await handler(body) : {};
    return {
      data: data ?? {},
      status: 200,
      statusText: "OK",
      headers: {},
      config,
      request: {},
    };
  };

  // 3) Favicon + fundo (simula a cena do jogo atrás da NUI transparente).
  const applyAssets = () => {
    let icon = document.querySelector("link[rel~='icon']");
    if (!icon) {
      icon = document.createElement("link");
      icon.rel = "icon";
      document.head.appendChild(icon);
    }
    icon.href = FAVICON_URL;

    const s = document.body.style;
    s.backgroundImage = `url("${BACKGROUND_URL}")`;
    s.backgroundSize = "cover";
    s.backgroundPosition = "center";
    s.backgroundRepeat = "no-repeat";
  };
  if (document.body) applyAssets();
  else document.addEventListener("DOMContentLoaded", applyAssets);

  // 4) Itens de exemplo (shape { Index, Active, Name, Price }). O `Index` é o
  // spawn-name do item: vira a imagem `inventory/<Index>.png`. Nomes abaixo
  // existem no CDN (atmusbr.github.io/inventory) pra render no browser.
  const ITEMS = [
    { Index: "water", Active: false, Name: "Água", Price: 120 },
    { Index: "copper", Active: false, Name: "Cobre", Price: 250 },
    { Index: "glass", Active: false, Name: "Vidro", Price: 90 },
    { Index: "rubber", Active: false, Name: "Borracha", Price: 60 },
    { Index: "aluminum", Active: false, Name: "Alumínio", Price: 35 },
    { Index: "leather", Active: false, Name: "Couro", Price: 410 },
  ];

  // 5) Helpers para testar pelo console do navegador (window.nui).
  const send = (Action, Payload) =>
    window.postMessage({ Action, Payload }, "*");

  window.nui = {
    send,
    // Payload do Open é uma TUPLA [active, items, name].
    open: (active = false, name = "Rota de Suprimentos", items = ITEMS) =>
      send("Open", [active, items, name]),
    close: () => send("Close"),
  };

  const seed = () => {
    window.nui.open();

    console.log(
      [
        "%c[mock] Helpers de teste (window.nui):",
        "  nui.open()                                  // abre com itens de exemplo",
        "  nui.open(true)                              // abre com rota já ativa",
        "  nui.open(false, 'Outra Rota', [...])        // payload custom",
        "  nui.close()                                 // fecha",
        "  nui.send('Open', [false, items, 'Nome'])    // evento cru",
      ].join("\n"),
      "font-weight:bold",
    );
  };

  // Espera o mount/listeners (App.vue registra o listener no onMounted).
  setTimeout(seed, 50);
}
