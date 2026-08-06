/**
 * Mock de ambiente NUI (FiveM) para rodar a interface no navegador durante o
 * dev. Fora do jogo não existe `GetParentResourceName`, as chamadas NUI
 * (`https://<resource>/<callback>`) não resolvem e o client nunca dispara os
 * `SendNUIMessage`. Este módulo simula tudo isso.
 *
 * O `fetchNui` usa `window.fetch` nativo, então o mock só substitui o `fetch` e
 * deixa passar tudo que não for URL de NUI — o tema real continua vindo do CDN.
 *
 * Todo o corpo fica atrás de `import.meta.env.DEV && isBrowser()`: em produção
 * (`vite build`) vira código morto e some do bundle, e dentro do CEF do FiveM
 * (`isBrowser()` falso) não ativa.
 */
import isBrowser from "@utils/isBrowser";

if (import.meta.env.DEV && isBrowser()) {
  const THEME_URL = "https://cdn.atmus.dev.br/theme.json";
  const BACKGROUND_URL = "https://cdn.atmus.dev.br/background-blur.jpg";
  const FAVICON_URL = "https://cdn.atmus.dev.br/favicon.png";

  // 1) Stub do resource name (usado por fetchNui/registerTheme).
  if (typeof window.GetParentResourceName !== "function") {
    window.GetParentResourceName = () => "routes";
  }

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

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const now = () => Math.floor(Date.now() / 1000);

  // 2) Itens de exemplo (shape { Index, Active, Name, Price }). O `Index` é o
  // spawn-name do item: vira a imagem `inventory/<Index>.webp`. Nomes abaixo
  // existem no CDN (cdn.atmus.dev.br/inventory) pra render no browser.
  const ITEMS = [
    { Index: "water", Active: false, Name: "Água", Price: 120 },
    { Index: "copper", Active: false, Name: "Cobre", Price: 250 },
    { Index: "glass", Active: false, Name: "Vidro", Price: 90 },
    { Index: "rubber", Active: false, Name: "Borracha", Price: 60 },
    { Index: "aluminum", Active: false, Name: "Alumínio", Price: 35 },
    { Index: "leather", Active: false, Name: "Couro", Price: 410 },
  ];

  // 3) Estado do painel administrativo. Espelha o schema do servidor, com os
  // mesmos nomes em PascalCase — trocar um deles aqui esconde um bug de contrato
  // em vez de revelá-lo.
  let itemPresets = [
    {
      Id: 1,
      Name: "Padrão",
      UsedBy: 2,
      Items: [
        { Item: "copper", Chance: 100, Min: 5, Max: 10, Price: 275 },
        { Item: "glass", Chance: 100, Min: 5, Max: 10, Price: 135 },
        { Item: "rubber", Chance: 100, Min: 5, Max: 10, Price: 175 },
        { Item: "aluminum", Chance: 100, Min: 5, Max: 10, Price: 275 },
        { Item: "weaponparts", Chance: 25, Min: 1, Max: 1, Price: 5225 },
      ],
    },
    {
      Id: 2,
      Name: "Química",
      UsedBy: 0,
      Items: [
        { Item: "sulfuric", Chance: 100, Min: 2, Max: 6, Price: 115 },
        { Item: "acetone", Chance: 100, Min: 2, Max: 6, Price: 145 },
      ],
    },
  ];

  // Poucos pontos de propósito: o preset real tem 63, e rolar 63 linhas no
  // navegador para conferir um layout não ajuda em nada.
  let coordPresets = [
    {
      Id: 1,
      Name: "Padrão",
      UsedBy: 2,
      Count: 4,
      Coords: [
        { x: 1183.48, y: -3304.0, z: 6.91 },
        { x: 861.2, y: -3185.01, z: 6.03 },
        { x: 797.0, y: -2988.46, z: 6.02 },
        { x: 670.53, y: -2667.53, z: 6.08 },
      ],
    },
    {
      Id: 2,
      Name: "Norte",
      UsedBy: 0,
      Count: 2,
      Coords: [
        { x: 2564.63, y: 4680.19, z: 34.07 },
        { x: 1960.92, y: 3753.83, z: 32.25 },
      ],
    },
  ];

  const service = (Id, Name, overrides = {}) => ({
    Id,
    Name,
    Label: Name,
    Permission: Name,
    Enabled: true,
    Route: false,
    Circle: 0.5,
    Mode: "Init",
    Init: { x: 1460.42, y: 168.91, z: 163.78 },
    Minimum: 0,
    Wanted: 0,
    Battlepass: 1,
    ExperienceName: "",
    ExperienceAmount: 0,
    PartyBonus: 1.1,
    DebugPoly: false,
    ItemPresetId: 1,
    CoordPresetId: 1,
    Ordering: Id,
    ActivePlayers: 0,
    UpdatedAt: now(),
    ...overrides,
  });

  let services = [
    // Um com gente dentro: é o único caminho que exercita o aviso de rename
    // travado, o botão "aplicar a quem está em rota" e o bloqueio de exclusão.
    service(1, "Barragem", { ActivePlayers: 2 }),
    service(2, "Cemiterio"),
    service(3, "Observatorio", { Enabled: false, Permission: "" }),
  ];

  let settings = { DeliveryCooldown: 1200, RetentionDays: 7, FlushSeconds: 60 };

  const nextId = (list) => Math.max(0, ...list.map((entry) => entry.Id)) + 1;

  /** Recalcula UsedBy dos presets — o servidor faz isso a cada AdminData. */
  const withUsage = () => {
    itemPresets.forEach((preset) => {
      preset.UsedBy = services.filter((s) => s.ItemPresetId === preset.Id).length;
    });
    coordPresets.forEach((preset) => {
      preset.UsedBy = services.filter((s) => s.CoordPresetId === preset.Id).length;
      preset.Count = preset.Coords.length;
    });
  };

  const adminData = () => {
    withUsage();

    return {
      IsAdmin: true,
      Services: clone(services),
      ItemPresets: clone(itemPresets),
      CoordPresets: clone(coordPresets),
      Settings: clone(settings),
      UpdatedAt: now(),
    };
  };

  /** Série diária sintética, para o gráfico ter forma em vez de uma linha reta. */
  const dailySeries = (days) => {
    const rows = [];

    for (let index = days - 1; index >= 0; index--) {
      const date = new Date(Date.now() - index * 86400000);
      const weekend = date.getDay() === 0 || date.getDay() === 6;
      const deliveries = Math.round((weekend ? 260 : 140) + Math.sin(index) * 40);

      rows.push({
        Day: date.toISOString().slice(0, 10),
        Starts: Math.round(deliveries / 9),
        Finishes: Math.round(deliveries / 14),
        Deliveries: deliveries,
        PartyDeliveries: Math.round(deliveries * 0.3),
        DroppedDeliveries: Math.round(deliveries * 0.05),
        ItemsGiven: deliveries * 6,
        Value: deliveries * 1450,
        CostPaid: deliveries * 210,
        Battlepass: deliveries,
        Seconds: deliveries * 42,
      });
    }

    return rows;
  };

  const callbacks = {
    Theme: () => getTheme(),

    // --- tela do jogador ---
    Start: (body) => {
      console.log("[mock] Start", body);
      return true;
    },
    Finish: () => {
      console.log("[mock] Finish");
      return false;
    },
    Close: () => ({}),

    // --- painel administrativo ---
    Refresh: () => adminData(),
    AdminClose: () => {
      send("AdminClose");
      return true;
    },

    SaveService: (body) => {
      if (!String(body.Name || "").trim()) {
        return { Success: false, Message: "Informe o nome do serviço." };
      }
      if (!body.Init) {
        return { Success: false, Message: "Capture a posição do ponto de início." };
      }

      const existing = services.find((entry) => entry.Id === body.Id);

      if (existing) {
        if (existing.Name !== body.Name && existing.ActivePlayers > 0) {
          return {
            Success: false,
            Message: "Há jogadores em rota — renomeie quando o serviço estiver vazio.",
          };
        }

        Object.assign(existing, body, { UpdatedAt: now() });
        return { Success: true, Message: "Serviço atualizado.", Service: clone(existing) };
      }

      const created = { ...service(nextId(services), body.Name), ...body, Id: nextId(services) };
      services.push(created);

      return { Success: true, Message: "Serviço criado.", Service: clone(created) };
    },

    ToggleService: (body) => {
      const entry = services.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Serviço não encontrado." };

      entry.Enabled = !!body.Enabled;
      return {
        Success: true,
        Message: entry.Enabled ? "Serviço ativado." : "Serviço desativado.",
        Service: clone(entry),
      };
    },

    DuplicateService: (body) => {
      const entry = services.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Serviço não encontrado." };

      const created = {
        ...clone(entry),
        Id: nextId(services),
        Name: `${entry.Name}Copia`,
        Enabled: false,
        ActivePlayers: 0,
      };
      services.push(created);

      return {
        Success: true,
        Message: "Serviço duplicado — está desativado até você mover o ponto.",
        Service: clone(created),
      };
    },

    DeleteService: (body) => {
      const entry = services.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Serviço não encontrado." };
      if (entry.ActivePlayers > 0) {
        return {
          Success: false,
          Message: "Há jogadores em rota — aguarde finalizarem para excluir.",
        };
      }

      services = services.filter((item) => item.Id !== body.Id);
      return { Success: true, Message: "Serviço excluído." };
    },

    SaveItemPreset: (body) => {
      if (!String(body.Name || "").trim()) {
        return { Success: false, Message: "Informe o nome do preset." };
      }
      if (!body.Items?.length) {
        return { Success: false, Message: "O preset precisa de pelo menos um insumo." };
      }

      const invalid = body.Items.some(
        (item) =>
          !item.Item ||
          !(Number(item.Chance) > 0) ||
          !(Number(item.Min) >= 1) ||
          Number(item.Max) < Number(item.Min) ||
          !(Number(item.Price) >= 0),
      );

      if (invalid) {
        return {
          Success: false,
          Message:
            "Preencha item, peso (maior que zero), quantidade (mín ≤ máx) e preço de todos os insumos.",
        };
      }

      const existing = itemPresets.find((entry) => entry.Id === body.Id);

      if (existing) {
        existing.Name = body.Name;
        existing.Items = clone(body.Items);
        return { Success: true, Message: "Preset atualizado.", Preset: clone(existing) };
      }

      const created = { Id: nextId(itemPresets), Name: body.Name, Items: clone(body.Items), UsedBy: 0 };
      itemPresets.push(created);

      return { Success: true, Message: "Preset criado.", Preset: clone(created) };
    },

    DuplicateItemPreset: (body) => {
      const entry = itemPresets.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Preset não encontrado." };

      const created = {
        Id: nextId(itemPresets),
        Name: `${entry.Name} (cópia)`,
        Items: clone(entry.Items),
        UsedBy: 0,
      };
      itemPresets.push(created);

      return { Success: true, Message: "Preset duplicado.", Preset: clone(created) };
    },

    DeleteItemPreset: (body) => {
      withUsage();
      const entry = itemPresets.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Preset não encontrado." };
      if (entry.UsedBy > 0) {
        return {
          Success: false,
          Message: `${entry.UsedBy} serviço(s) usam este preset — troque neles antes de excluir.`,
        };
      }

      itemPresets = itemPresets.filter((item) => item.Id !== body.Id);
      return { Success: true, Message: "Preset excluído." };
    },

    SaveCoordPreset: (body) => {
      if (!String(body.Name || "").trim()) {
        return { Success: false, Message: "Informe o nome do preset." };
      }
      if ((body.Coords?.length ?? 0) < 2) {
        return { Success: false, Message: "O preset precisa de pelo menos duas entregas." };
      }

      const existing = coordPresets.find((entry) => entry.Id === body.Id);

      if (existing) {
        existing.Name = body.Name;
        existing.Coords = clone(body.Coords);
        existing.Count = existing.Coords.length;
        return { Success: true, Message: "Preset atualizado.", Preset: clone(existing) };
      }

      const created = {
        Id: nextId(coordPresets),
        Name: body.Name,
        Coords: clone(body.Coords),
        Count: body.Coords.length,
        UsedBy: 0,
      };
      coordPresets.push(created);

      return { Success: true, Message: "Preset criado.", Preset: clone(created) };
    },

    DuplicateCoordPreset: (body) => {
      const entry = coordPresets.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Preset não encontrado." };

      const created = {
        Id: nextId(coordPresets),
        Name: `${entry.Name} (cópia)`,
        Coords: clone(entry.Coords),
        Count: entry.Coords.length,
        UsedBy: 0,
      };
      coordPresets.push(created);

      return { Success: true, Message: "Preset duplicado.", Preset: clone(created) };
    },

    DeleteCoordPreset: (body) => {
      withUsage();
      const entry = coordPresets.find((item) => item.Id === body.Id);
      if (!entry) return { Success: false, Message: "Preset não encontrado." };
      if (entry.UsedBy > 0) {
        return {
          Success: false,
          Message: `${entry.UsedBy} serviço(s) usam este preset — troque neles antes de excluir.`,
        };
      }

      coordPresets = coordPresets.filter((item) => item.Id !== body.Id);
      return { Success: true, Message: "Preset excluído." };
    },

    SaveSettings: (body) => {
      const cooldown = Number(body.DeliveryCooldown);
      if (!(cooldown >= 250 && cooldown <= 60000)) {
        return {
          Success: false,
          Message: "A carência entre entregas precisa ficar entre 250 e 60000 ms.",
        };
      }

      settings = {
        DeliveryCooldown: cooldown,
        RetentionDays: Number(body.RetentionDays),
        FlushSeconds: Number(body.FlushSeconds),
      };

      return { Success: true, Message: "Configurações salvas.", Settings: clone(settings) };
    },

    ForceSync: (body) => {
      const entry = services.find((item) => item.Id === body.Id);
      const affected = entry?.ActivePlayers ?? 0;

      return {
        Success: true,
        Message: affected > 0
          ? `${affected} jogador(es) sincronizado(s).`
          : "Ninguém está em rota neste serviço.",
      };
    },

    Stats: (body) => {
      const days = Number(body?.Days) || 7;
      const daily = dailySeries(days);
      const totals = daily.reduce(
        (acc, row) => {
          Object.keys(acc).forEach((key) => {
            if (row[key] !== undefined) acc[key] += row[key];
          });
          return acc;
        },
        {
          Starts: 0,
          Finishes: 0,
          Deliveries: 0,
          PartyDeliveries: 0,
          DroppedDeliveries: 0,
          ItemsGiven: 0,
          Value: 0,
          CostPaid: 0,
          Battlepass: 0,
          Seconds: 0,
        },
      );

      totals.Players = 37;

      return {
        Days: days,
        RetentionDays: settings.RetentionDays,
        RawDays: Math.min(days, settings.RetentionDays),
        Totals: totals,
        Daily: daily,
        Services: services.map((entry, index) => ({
          ServiceId: entry.Id,
          Name: entry.Label || entry.Name,
          Deliveries: Math.round(totals.Deliveries / (index + 2)),
          Value: Math.round(totals.Value / (index + 2)),
          Starts: Math.round(totals.Starts / (index + 2)),
          Finishes: Math.round(totals.Finishes / (index + 2)),
        })),
        Items: itemPresets[0].Items.map((item, index) => ({
          Item: item.Item,
          Amount: 4200 - index * 600,
          Rolls: 900 - index * 100,
        })),
        Players: [
          { Passport: 42, Name: "Ana Ribeiro", Deliveries: 312, Value: 421000 },
          { Passport: 77, Name: "Bruno Alves", Deliveries: 288, Value: 388000 },
          { Passport: 91, Name: "Caio Nunes", Deliveries: 141, Value: 190000 },
        ],
        Recent: [
          { Passport: 42, Name: "Ana Ribeiro", Service: "Barragem", ItemCount: 8, Value: 1420, PartySize: 2, Dropped: false, CreatedAt: now() - 60 },
          { Passport: 77, Name: "Bruno Alves", Service: "Cemiterio", ItemCount: 5, Value: 980, PartySize: 0, Dropped: true, CreatedAt: now() - 240 },
        ],
        UpdatedAt: now(),
      };
    },

    Live: () =>
      services
        .filter((entry) => entry.ActivePlayers > 0)
        .flatMap((entry) => [
          {
            Passport: 42,
            Name: "Ana Ribeiro",
            Service: entry.Name,
            Label: entry.Label || entry.Name,
            StartedAt: now() - 1840,
            Seconds: 1840,
            Deliveries: 12,
            Value: 17400,
            Cost: 1150,
            Items: 5,
          },
          {
            Passport: 77,
            Name: "Bruno Alves",
            Service: entry.Name,
            Label: entry.Label || entry.Name,
            StartedAt: now() - 420,
            Seconds: 420,
            Deliveries: 3,
            Value: 4100,
            Cost: 860,
            Items: 4,
          },
        ]),

    // Capturas no mundo não existem no navegador: devolvem um ponto plausível e
    // reabrem o painel, para o ciclo "sai da NUI e volta com o rascunho" ser
    // testável fora do jogo.
    CaptureInit: (body) => {
      setTimeout(
        () =>
          send("AdminOpen", {
            ...adminData(),
            Form: { ...body, Init: { x: 128.4, y: -1082.7, z: 29.2 } },
          }),
        400,
      );
      return true;
    },

    CaptureCoords: (body) => {
      const captured = [
        { x: 512.1, y: -1204.4, z: 29.3 },
        { x: 598.7, y: -1310.9, z: 28.1 },
      ];

      setTimeout(
        () =>
          send("AdminOpen", {
            ...adminData(),
            Form: {
              ...body,
              Coords: body.Append ? [...(body.Coords || []), ...captured] : captured,
            },
          }),
        400,
      );
      return true;
    },

    GoToPoint: () => true,
    PreviewCoords: () => true,
  };

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input?.url ?? "");
    const match = /^https?:\/\/(?:routes|vrp|nui-fallback)\/(.+)$/.exec(url);
    if (!match) return realFetch(input, init);

    const method = match[1];
    let body = {};
    try {
      if (init?.body) body = JSON.parse(init.body);
    } catch {
      /* corpo não-JSON, ignora */
    }

    const handler = callbacks[method];
    const data = handler ? await handler(body) : {};

    if (method !== "Theme") console.log(`[mock] ${method}`, body, data);

    return new Response(JSON.stringify(data ?? {}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  // 4) Favicon + fundo (simula a cena do jogo atrás da NUI transparente).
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

  // 5) Helpers para testar pelo console do navegador (window.nui).
  const send = (Action, Payload) => window.postMessage({ Action, Payload }, "*");

  window.nui = {
    send,
    // Payload do Open é uma TUPLA [active, items, name].
    open: (active = false, name = "Rota de Suprimentos", items = ITEMS) =>
      send("Open", [active, items, name]),
    close: () => send("Close"),
    admin: () => send("AdminOpen", adminData()),
    closeAdmin: () => send("AdminClose"),
    reset: () => window.location.reload(),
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
        "  nui.admin()                                 // abre o painel administrativo",
        "  nui.closeAdmin()                            // fecha o painel",
        "  nui.reset()                                 // recarrega e zera o estado",
      ].join("\n"),
      "font-weight:bold",
    );
  };

  // Espera o mount/listeners (App.vue registra o listener no onMounted).
  setTimeout(seed, 50);
}
