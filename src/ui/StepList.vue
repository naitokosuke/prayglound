<script setup lang="ts" vapor>
export interface Step {
  readonly id: string;
  readonly label: string;
  readonly state: "pending" | "active" | "done" | "error";
  readonly detail?: string;
}

const { steps } = defineProps<{ steps: readonly Step[] }>();
</script>

<template>
  <ol class="steps">
    <li v-for="step in steps" :key="step.id" class="step" :data-state="step.state">
      <span aria-hidden="true" class="mark" />
      <span class="label">{{ step.label }}</span>
      <span v-if="step.detail !== undefined" class="detail">{{ step.detail }}</span>
    </li>
  </ol>
</template>

<style scoped>
.steps {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.step {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--fg-subtle);
  font-size: 0.8125rem;

  &[data-state="active"] {
    color: var(--fg);
  }
  &[data-state="done"] {
    color: var(--fg-muted);
  }
  &[data-state="error"] {
    color: var(--danger);
  }
}
.mark {
  flex: none;
  width: 14px;
  height: 14px;
  border: 2px solid var(--border-strong);
  border-radius: 50%;

  .step[data-state="active"] & {
    border-color: var(--accent-soft);
    border-top-color: var(--accent);
    animation: spin 700ms linear infinite;
  }
  .step[data-state="done"] & {
    position: relative;
    border-color: var(--success);
    background: var(--success);
  }
  .step[data-state="done"] &::after {
    content: "";
    position: absolute;
    inset-block-start: 0;
    inset-inline-start: 3px;
    width: 3px;
    height: 6px;
    border: solid var(--surface);
    border-width: 0 2px 2px 0;
    rotate: 45deg;
  }
  .step[data-state="error"] & {
    border-color: var(--danger);
    background: var(--danger);
  }
}
.detail {
  color: var(--fg-subtle);
  font-variant-numeric: tabular-nums;
}
@keyframes spin {
  to {
    rotate: 1turn;
  }
}
</style>
