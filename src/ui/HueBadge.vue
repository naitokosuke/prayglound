<script setup lang="ts" vapor>
const { label, hue } = defineProps<{ label: string; hue: number }>();
</script>

<template>
  <span aria-hidden="true" class="badge" :style="{ '--hue': hue }">{{ label }}</span>
</template>

<style scoped>
.badge {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: light-dark(oklch(0.6 0.17 var(--hue) / 0.14), oklch(0.75 0.15 var(--hue) / 0.16));
  color: light-dark(oklch(0.45 0.17 var(--hue)), oklch(0.84 0.13 var(--hue)));
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}
</style>
