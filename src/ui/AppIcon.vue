<script setup lang="ts" vapor>
import { ICON_PATHS, type IconName } from "./icons.ts";

const { name, filled } = defineProps<{ name: IconName; filled?: boolean }>();
</script>

<template>
  <svg
    aria-hidden="true"
    class="icon"
    focusable="false"
    height="16"
    viewBox="0 0 24 24"
    width="16"
    :data-filled="filled"
  >
    <path :d="ICON_PATHS[name]" />
  </svg>
</template>

<style scoped>
.icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;

  &[data-filled="true"] {
    fill: currentColor;
    stroke-width: 1;
  }
}
</style>
