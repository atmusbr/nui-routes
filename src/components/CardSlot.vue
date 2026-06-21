<script setup>
import { computed } from "vue";
import { useSettingsStore } from "@stores/settings";

const props = defineProps({
  active: { type: Boolean, default: false, required: true },
  click: { type: [Boolean, null], default: false },
});

const settings = useSettingsStore();

const classes = computed(() => {
  if (!props.click) return "bg-from/40 border-from/5";
  return (
    (settings.active ? "pointer-events-none " : "cursor-pointer ") +
    (props.active
      ? settings.grayscale
        ? "bg-white/10 border-white/30"
        : "bg-main/20 border-main/50"
      : "bg-from/40 border-from/5 " +
        (settings.grayscale
          ? "hover:bg-white/10 hover:border-white/30"
          : "hover:bg-main/10 hover:border-main/50"))
  );
});
</script>

<template>
  <div
    :class="[
      'w-[8.125rem] h-[9.675rem] rounded border p-2.5 relative flex flex-col items-stretch gap-1 overflow-hidden group transition-colors',
      classes,
    ]"
  >
    <div
      v-if="settings.active"
      class="absolute top-0 left-0 w-full h-full z-50"
    ></div>
    <slot />
  </div>
</template>
