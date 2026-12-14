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
  border-bottom: 1px solid var(--border);
  scrollbar-width: none;
}
.tab {
  flex: none;
  min-height: 36px;
  padding: 0 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;

  &:hover {
    color: var(--fg);
  }
  &[aria-selected="true"] {
    border-bottom-color: var(--accent);
    color: var(--fg);
  }
  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
}
</style>
