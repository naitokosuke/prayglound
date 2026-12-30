<script setup lang="ts" vapor>
import { shallowRef, useTemplateRef } from "vue";

const { ratio, label } = defineProps<{ ratio: number; label: string }>();
const emit = defineEmits<{ resize: [ratio: number] }>();
defineSlots<{ first(): unknown; second(): unknown }>();

const MIN = 0.2;
const MAX = 0.8;
const KEY_STEP = 0.02;

const root = useTemplateRef<HTMLDivElement>("root");
const dragging = shallowRef(false);

const clamp = (value: number): number => Math.min(MAX, Math.max(MIN, value));

const percent = (): number => Math.round(clamp(ratio) * 100);

const columns = (): Record<string, string> => ({
  "--first": `${String(clamp(ratio))}fr`,
  "--second": `${String(1 - clamp(ratio))}fr`,
});

const start = (event: PointerEvent): void => {
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragging.value = true;
  }
};

const drag = (event: PointerEvent): void => {
  const element = root.value;
  if (!dragging.value || element === null) {
    return;
  }
  const box = element.getBoundingClientRect();
  if (box.width > 0) {
    emit("resize", clamp((event.clientX - box.left) / box.width));
  }
};

const stop = (): void => {
  dragging.value = false;
};

const nudge = (event: KeyboardEvent): void => {
  const step = event.key === "ArrowRight" ? KEY_STEP : event.key === "ArrowLeft" ? -KEY_STEP : 0;
  if (step !== 0) {
    event.preventDefault();
    emit("resize", clamp(ratio + step));
  }
};
</script>

<template>
  <div ref="root" class="split" :data-dragging="dragging" :style="columns()">
    <div class="side first"><slot name="first" /></div>
    <button
      type="button"
      aria-orientation="vertical"
      class="handle"
      role="separator"
      :aria-label="label"
      :aria-valuenow="percent()"
      aria-valuemax="80"
      aria-valuemin="20"
      @pointerdown="start"
      @pointermove="drag"
      @pointerup="stop"
      @pointercancel="stop"
      @keydown="nudge"
    />
    <div class="side second"><slot name="second" /></div>
  </div>
</template>

<style scoped>
.split {
  display: grid;
  grid-template-columns: minmax(0, var(--first)) 12px minmax(0, var(--second));
  min-height: 0;
  height: 100%;

  &[data-dragging="true"] {
    cursor: col-resize;
    user-select: none;
  }
}
.side {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.handle {
  position: relative;
  padding: 0;
  border: 0;
  background: none;
  cursor: col-resize;
  touch-action: none;

  &::after {
    content: "";
    position: absolute;
    inset-block: 0;
    inset-inline: 5px;
    border-radius: 2px;
    background: transparent;
    transition: background 120ms;
  }
  &:hover::after,
  &:focus-visible::after,
  .split[data-dragging="true"] &::after {
    background: var(--accent);
  }
  &:focus-visible {
    outline: none;
  }
}

@media (width < 900px) {
  .split {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: auto;
  }
  .handle {
    display: none;
  }
  .first {
    height: 62dvh;
  }
  .second {
    height: 56dvh;
  }
}
</style>
