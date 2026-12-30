<script setup lang="ts" vapor>
// タブの並び。選んだタブは親が持ち、select で返す。左右の矢印キーでも動かせる
export interface Tab {
  readonly id: string;
  readonly label: string;
}

const { tabs, selected, label } = defineProps<{
  tabs: readonly Tab[];
  selected: string;
  label: string;
}>();
const emit = defineEmits<{ select: [id: string] }>();

const pick = (event: MouseEvent): void => {
  const { currentTarget } = event;
  if (currentTarget instanceof HTMLButtonElement) {
    emit("select", currentTarget.dataset["id"] ?? "");
  }
};

const move = (event: KeyboardEvent): void => {
  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
  if (step === 0 || tabs.length === 0) {
    return;
  }
  event.preventDefault();
  const index = tabs.findIndex((tab) => tab.id === selected);
  const next = tabs.at((index + step + tabs.length) % tabs.length);
  if (next !== undefined) {
    emit("select", next.id);
    const { currentTarget } = event;
    if (currentTarget instanceof HTMLElement) {
      currentTarget.parentElement
        ?.querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(next.id)}"]`)
        ?.focus();
    }
  }
};
</script>

<template>
  <div class="tabs" role="tablist" :aria-label="label">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="tab"
      role="tab"
      :data-id="tab.id"
      :aria-selected="tab.id === selected"
      :tabindex="tab.id === selected ? 0 : -1"
      @click="pick"
      @keydown="move"
    >{{ tab.label }}</button>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  padding-inline: 6px;
  border-bottom: 1px solid var(--border);
  scrollbar-width: none;
}
.tab {
  position: relative;
  flex: none;
  min-height: 38px;
  padding: 0 10px;
  border: 0;
  background: none;
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8125rem;
  white-space: nowrap;
  cursor: pointer;
  transition: color 120ms;

  &::after {
    content: "";
    position: absolute;
    inset-inline: 8px;
    inset-block-end: -1px;
    height: 2px;
    border-radius: 2px 2px 0 0;
    background: transparent;
  }
  &:hover {
    color: var(--fg);
  }
  &[aria-selected="true"] {
    color: var(--fg);
    font-weight: 600;
  }
  &[aria-selected="true"]::after {
    background: var(--accent);
  }
  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -4px;
    border-radius: var(--radius-small);
  }
}
</style>
