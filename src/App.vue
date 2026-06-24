<script setup>
import { onMounted } from "vue";
import { useSettingsStore } from "@stores/settings";
import registerTheme from "@utils/registerTheme";
import CardSlot from "@components/CardSlot.vue";
import Logo from "@icons/Logo.vue";
import { formatNumber as money } from "@utils/formatNumber";
import itemImage from "@utils/itemImage";

const settings = useSettingsStore();

const start = () => {
  if (settings.activeItems.length <= 0) return;
  settings.start();
};
const toggle = (index) => {
  if (settings.items[index])
    settings.items[index].Active = !settings.items[index].Active;
};

onMounted(() => {
  registerTheme();
  document.addEventListener("keydown", (e) => {
    if (settings.display && "Escape" === e.key) settings.close();
  });
  window.addEventListener("message", (e) => {
    const message = e.data;
    switch (message.Action) {
      case "Open": {
        const [active, items, name] = message.Payload;
        settings.active = active;
        settings.name = name;
        settings.items = items;
        settings.display = true;
        break;
      }
      case "Close":
        settings.display = false;
    }
  });
});
</script>

<template>
  <Transition name="fade">
    <div
      v-if="settings.display"
      :class="[
        'flex items-center h-full p-16',
        { 'bg-default': settings.shadow },
      ]"
      :style="settings.styles"
    >
      <div
        v-if="settings.shadow"
        class="absolute top-0 left-0 w-full h-full z-0 pointer-events-none opacity-50"
      >
        <Logo
          :class="[
            'absolute -top-[25rem] -left-[17.5rem] w-[50rem] h-[50rem] opacity-5',
            settings.grayscale ? 'text-white' : 'text-main',
          ]"
        />
        <div
          :class="[
            'absolute -top-[34.5rem] -left-[30rem] w-[60rem] h-[60rem] opacity-40',
            settings.grayscale
              ? 'bg-shadow-circle-grayscale'
              : 'bg-shadow-circle',
          ]"
        ></div>
        <Logo
          :class="[
            'absolute -top-[29.5rem] -left-[25rem] w-[50rem] h-[50rem]',
            settings.grayscale ? 'text-white opacity-50' : 'text-main',
          ]"
        />
        <div
          :class="[
            'absolute -top-[17.5rem] -left-[15.5rem] w-[60rem] h-[60rem] opacity-20',
            settings.grayscale
              ? 'bg-shadow-circle-grayscale'
              : 'bg-shadow-circle',
          ]"
        ></div>
      </div>

      <div
        class="relative w-[25.875rem] h-full flex flex-col items-stretch gap-6"
      >
        <div class="space-y-1">
          <h1 class="text-4xl font-extrabold">{{ settings.name }}</h1>
          <p class="text-white/30">Selecione os insumos desejados</p>
        </div>

        <div
          class="flex-1 overflow-hidden overflow-y-auto scrollbar-hide grid grid-cols-3 gap-3 auto-rows-min"
        >
          <CardSlot
            v-for="(item, index) in settings.items"
            :key="item.Index"
            :active="item.Active"
            click
            @click="toggle(index)"
          >
            <div class="flex-1 w-full relative z-10">
              <div
                class="h-full w-full bg-contain bg-center bg-no-repeat"
                :style="{
                  backgroundImage: `url(${itemImage(item.Index)})`,
                }"
              ></div>
            </div>
            <div
              :class="[
                'text-center text-xs transition-colors truncate',
                item.Active
                  ? settings.grayscale
                    ? 'text-white'
                    : 'text-main'
                  : 'text-white/30 ' +
                    (settings.grayscale
                      ? 'group-hover:text-white'
                      : 'group-hover:text-main'),
              ]"
            >
              {{ item.Name }}
            </div>
          </CardSlot>
        </div>

        <div
          class="bg-from/40 py-4 px-6 rounded flex flex-col items-stretch gap-2 relative overflow-hidden"
        >
          <div
            v-if="settings.active"
            class="absolute top-0 left-0 w-full h-full"
          ></div>
          <div class="flex items-center justify-between gap-2">
            <p class="text-white/50">Insumos Selecionados</p>
            <p>{{ settings.activeItems.length }}</p>
          </div>
          <div class="flex items-center justify-between gap-2">
            <p class="text-white/50">Custo da Rota</p>
            <p>{{ settings.currency }} {{ money(settings.price) }}</p>
          </div>
        </div>

        <div class="space-y-2">
          <button
            v-if="settings.active"
            class="relative block w-full rounded p-3 font-medium text-reject-letter bg-reject-background transition-colors hover:bg-reject-background-hover tracking-widest"
            @click="settings.finish"
          >
            Finalizar Rota
          </button>
          <button
            v-else
            class="relative block w-full rounded p-3 font-medium text-accept-letter bg-accept-background transition-colors hover:bg-accept-background-hover tracking-widest"
            @click="start"
          >
            Iniciar Rota
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
