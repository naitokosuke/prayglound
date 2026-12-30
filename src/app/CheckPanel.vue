<script setup lang="ts" vapor>
import { computed } from "vue";
import AppIcon from "../ui/AppIcon.vue";
import HueBadge from "../ui/HueBadge.vue";

export interface CheckRow {
  readonly id: string;
  readonly title: string;
  readonly envTitle: string;
  readonly badge: { readonly label: string; readonly hue: number };
  readonly status: "idle" | "queued" | "running" | "passed" | "failed";
  readonly detail: string;
  readonly ms?: number;
}

const { rows } = defineProps<{ rows: readonly CheckRow[] }>();
const emit = defineEmits<{ "check-all": []; "check-one": [id: string]; open: [id: string] }>();

const STATUS_LABEL: Record<CheckRow["status"], string> = {
  idle: "未検査",
  queued: "待機中",
  running: "検査中",
  passed: "合格",
  failed: "不合格",
};

const count = (status: CheckRow["status"]): number =>
  rows.filter((row) => row.status === status).length;

const progress = computed(() => {
  const passed = count("passed");
  const failed = count("failed");
  const busy = count("queued") + count("running");
  return { passed, failed, busy, done: passed + failed };
});

const idOf = (event: MouseEvent): string | undefined =>
  event.currentTarget instanceof HTMLButtonElement ? event.currentTarget.dataset["id"] : undefined;

const checkOne = (event: MouseEvent): void => {
  const id = idOf(event);
  if (id !== undefined) {
    emit("check-one", id);
  }
};

const open = (event: MouseEvent): void => {
  const id = idOf(event);
  if (id !== undefined) {
    emit("open", id);
  }
};

const checkAll = (): void => {
  emit("check-all");
};

const seconds = (ms: number | undefined): string =>
  ms === undefined ? "" : `${(ms / 1000).toFixed(2)} 秒`;
</script>

<template>
  <div class="checks">
    <header class="summary">
      <div class="text">
        <h3 class="heading">すべての言語を検査</h3>
        <p class="lead">
          登録された例をひとつずつ実行し、終了コードと出力を期待する値と突き合わせます
        </p>
      </div>
      <button type="button" class="all" :disabled="progress.busy > 0" @click="checkAll">
        <AppIcon name="checks" />
        {{ progress.busy > 0 ? "検査中" : "すべて検査" }}
      </button>
    </header>

    <div
      aria-label="検査の進み具合"
      aria-valuemin="0"
      class="meter"
      role="progressbar"
      :aria-valuemax="rows.length"
      :aria-valuenow="progress.done"
    >
      <span class="bar passed" :style="{ flexGrow: progress.passed }" />
      <span class="bar failed" :style="{ flexGrow: progress.failed }" />
      <span class="bar rest" :style="{ flexGrow: rows.length - progress.done }" />
    </div>
    <p class="tally" role="status">
      <span class="ok">{{ progress.passed }} 合格</span>
      <span v-if="progress.failed > 0" class="ng">{{ progress.failed }} 不合格</span>
      <span>全 {{ rows.length }} 例</span>
    </p>

    <ul class="rows">
      <li v-for="row in rows" :key="row.id" class="row" :data-status="row.status">
        <HueBadge :label="row.badge.label" :hue="row.badge.hue" />
        <button type="button" class="name" :data-id="row.id" @click="open">
          <span class="title">{{ row.title }}</span>
          <span class="detail">{{ row.detail === "" ? row.envTitle : row.detail }}</span>
        </button>
        <span class="time">{{ seconds(row.ms) }}</span>
        <span class="status">{{ STATUS_LABEL[row.status] }}</span>
        <button
          type="button"
          class="one"
          :data-id="row.id"
          :disabled="row.status === 'queued' || row.status === 'running'"
          :aria-label="`${row.title} を検査`"
          :title="`${row.title} を検査`"
          @click="checkOne"
        >
          <AppIcon filled name="play" />
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.checks {
  height: 100%;
  overflow: auto;
  padding: 16px;
}
.summary {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
}
.heading {
  margin: 0;
  font-size: 0.9375rem;
}
.lead {
  margin: 2px 0 0;
  color: var(--fg-muted);
  font-size: 0.75rem;
}
.all {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  min-height: 34px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-small);
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--accent);
    color: var(--accent);
  }
  &:disabled {
    opacity: 0.6;
    cursor: progress;
  }
}
.meter {
  display: flex;
  gap: 2px;
  height: 6px;
  margin-block: 14px 6px;
  overflow: hidden;
  border-radius: 999px;
}
.bar {
  flex: 0 0 0;
  transition: flex-grow 300ms;

  &.passed {
    background: var(--success);
  }
  &.failed {
    background: var(--danger);
  }
  &.rest {
    background: var(--surface-hover);
  }
}
.tally {
  display: flex;
  gap: 12px;
  margin: 0 0 12px;
  color: var(--fg-subtle);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;

  & .ok {
    color: var(--success);
  }
  & .ng {
    color: var(--danger);
  }
}
.rows {
  display: grid;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-small);
  list-style: none;
}
.row {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px 8px 6px 10px;
  background: var(--surface);

  & + .row {
    border-block-start: 1px solid var(--border);
  }
}
.name {
  display: grid;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--fg);
  font: inherit;
  text-align: start;
  cursor: pointer;

  &:hover .title {
    color: var(--accent);
  }
}
.title {
  overflow: hidden;
  font-size: 0.8125rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.detail {
  overflow: hidden;
  color: var(--fg-subtle);
  font-size: 0.6875rem;
  text-overflow: ellipsis;
  white-space: nowrap;

  .row[data-status="failed"] & {
    color: var(--danger);
  }
}
.time {
  color: var(--fg-subtle);
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}
.status {
  flex: none;
  min-width: 52px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--surface-raised);
  color: var(--fg-muted);
  font-size: 0.6875rem;
  font-weight: 600;
  text-align: center;

  .row[data-status="passed"] & {
    background: var(--success-soft);
    color: var(--success);
  }
  .row[data-status="failed"] & {
    background: var(--danger-soft);
    color: var(--danger);
  }
  .row[data-status="running"] & {
    background: var(--accent-soft);
    color: var(--accent);
  }
}
.one {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: var(--radius-small);
  background: none;
  color: var(--fg-subtle);
  cursor: pointer;

  &:hover:not(:disabled) {
    background: var(--surface-hover);
    color: var(--accent);
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
}
</style>
