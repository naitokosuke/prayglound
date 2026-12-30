<script setup lang="ts" vapor>
import { shallowRef, watch } from "vue";
import AppIcon from "../ui/AppIcon.vue";
import RunOutput from "../ui/RunOutput.vue";
import StepList, { type Step } from "../ui/StepList.vue";
import TabList from "../ui/TabList.vue";
import TerminalView, { type TerminalPort } from "../ui/TerminalView.vue";
import { useFlash } from "./browser.ts";
import CheckPanel, { type CheckRow } from "./CheckPanel.vue";
import type { Measurement, RunRecord } from "./recorder.ts";

export type { CheckRow } from "./CheckPanel.vue";
export type { Step } from "../ui/StepList.vue";

const { runs, steps, ready, terminal, checkRows, buildLog, measurements } = defineProps<{
  runs: readonly RunRecord[];
  steps: readonly Step[];
  ready: boolean;
  terminal: TerminalPort | null;
  checkRows: readonly CheckRow[];
  buildLog: string;
  measurements: readonly Measurement[];
}>();
const emit = defineEmits<{
  "clear-runs": [];
  "check-all": [];
  "check-one": [id: string];
  open: [id: string];
  "copy-report": [];
}>();

const panels = [
  { id: "output", label: "出力" },
  { id: "terminal", label: "端末" },
  { id: "check", label: "検査" },
  { id: "build", label: "ビルドログ" },
  { id: "measure", label: "計測" },
];
const panel = shallowRef("output");
const terminalOpened = shallowRef(false);
const { on: copied, flash } = useFlash();

watch(
  () => runs.length,
  (count, before) => {
    if (count > before) {
      panel.value = "output";
    }
  },
);

const selectPanel = (id: string): void => {
  panel.value = id;
  if (id === "terminal") {
    terminalOpened.value = true;
  }
};

const clearRuns = (): void => {
  emit("clear-runs");
};

const checkAll = (): void => {
  emit("check-all");
};

const checkOne = (id: string): void => {
  emit("check-one", id);
};

const open = (id: string): void => {
  emit("open", id);
};

const copyReport = (): void => {
  emit("copy-report");
  flash();
};
</script>

<template>
  <section aria-label="結果" class="card">
    <div class="head">
      <TabList
        class="head-tabs"
        label="結果"
        :tabs="panels"
        :selected="panel"
        @select="selectPanel"
      />
      <button
        v-if="panel === 'output' && runs.length > 0"
        type="button"
        aria-label="出力を消す"
        class="ghost square"
        title="出力を消す"
        @click="clearRuns"
      >
        <AppIcon name="trash" />
      </button>
    </div>
    <div class="panel" role="tabpanel">
      <RunOutput v-show="panel === 'output'" class="fill" :entries="runs">
        <template #empty>
          <div class="welcome">
            <h2 class="welcome-title">{{
              ready ? "準備ができました" : "準備しています"
            }}</h2>
            <StepList :steps />
            <p class="hint">
              <kbd class="key">⌘</kbd> / <kbd class="key">Ctrl</kbd> +
              <kbd class="key">Enter</kbd> で実行。準備中に押しても、終わりしだい動きます
            </p>
          </div>
        </template>
      </RunOutput>
      <div v-show="panel === 'terminal'" class="fill terminal">
        <p v-if="terminal === null" class="empty on-dark"
        >Linux が起動すると、ここで Debian の端末が使えます</p>
        <TerminalView v-else-if="terminalOpened" :port="terminal" />
      </div>
      <CheckPanel
        v-show="panel === 'check'"
        class="fill"
        :rows="checkRows"
        @check-all="checkAll"
        @check-one="checkOne"
        @open="open"
      />
      <pre v-show="panel === 'build'" class="fill log">{{
        buildLog === "" ? "環境のビルドログがここに出ます" : buildLog
      }}</pre>
      <div v-show="panel === 'measure'" class="fill measure">
        <table v-if="measurements.length > 0" class="table">
          <thead>
            <tr>
              <th scope="col">段階</th>
              <th class="number" scope="col">秒</th>
              <th scope="col">メモ</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in measurements" :key="m.id">
              <td>{{ m.label }}</td>
              <td class="number">{{ (m.ms / 1000).toFixed(2) }}</td>
              <td class="memo">{{ m.note }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty">起動、ビルド、実行にかかった時間がここに並びます</p>
        <button v-if="measurements.length > 0" type="button" class="ghost" @click="copyReport">
          <AppIcon :name="copied ? 'check' : 'copy'" />
          {{ copied ? "コピーしました" : "計測結果をコピー" }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--editor-bg);
  box-shadow: 0 1px 2px var(--shadow);
}
.head {
  display: flex;
  gap: 8px;
  align-items: center;
  padding-inline-end: 6px;
  border-block-end: 1px solid var(--border);
  background: var(--surface);

  & .head-tabs {
    flex: 1;
    border-block-end: 0;
  }
}
.panel {
  position: relative;
  flex: 1;
  min-height: 0;
}
.fill {
  position: absolute;
  inset: 0;
}
.terminal {
  background: var(--terminal-bg);
}
.welcome {
  display: grid;
  gap: 18px;
  max-width: 420px;
  padding: 24px;
}
.welcome-title {
  margin: 0;
  font-size: 1.125rem;
  letter-spacing: -0.01em;
}
.hint {
  margin: 0;
  color: var(--fg-subtle);
  font-size: 0.75rem;
  line-height: 1.9;
}
.key {
  padding: 2px 6px;
  border: 1px solid var(--border-strong);
  border-block-end-width: 2px;
  border-radius: 5px;
  background: var(--surface);
  color: var(--fg-muted);
  font-family: var(--font-sans);
  font-size: 0.6875rem;
}
.log {
  margin: 0;
  padding: 12px 14px;
  overflow: auto;
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}
.measure {
  overflow: auto;
  padding: 12px 14px;
}
.table {
  width: 100%;
  margin-block-end: 12px;
  border-collapse: collapse;
  font-size: 0.8125rem;

  & th {
    color: var(--fg-subtle);
    font-size: 0.6875rem;
    font-weight: 600;
  }
  & th,
  & td {
    padding: 6px 8px;
    border-block-end: 1px solid var(--border);
    text-align: start;
  }
  & .number {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    text-align: end;
  }
  & .memo {
    color: var(--fg-muted);
    font-size: 0.75rem;
  }
}
.empty {
  margin: 0;
  padding: 16px;
  color: var(--fg-muted);
  font-size: 0.8125rem;

  &.on-dark {
    color: color-mix(in oklch, var(--terminal-fg) 60%, transparent);
  }
}
.ghost {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-small);
  background: none;
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  transition:
    background 120ms,
    color 120ms,
    border-color 120ms;

  &:hover:not(:disabled) {
    border-color: var(--border-strong);
    background: var(--surface-hover);
    color: var(--fg);
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
  &.square {
    width: 32px;
    padding: 0;
  }
}
</style>
