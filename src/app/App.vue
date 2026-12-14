<script setup lang="ts" vapor>
// vapor 属性がないと Vize が VaporComponent として型付けしない
import { computed, onBeforeUnmount, onMounted, shallowRef } from "vue";
import EditorPane from "../ui/EditorPane.vue";
import RunOutput from "../ui/RunOutput.vue";
import TabList from "../ui/TabList.vue";
import TerminalView from "../ui/TerminalView.vue";
import { createEditor } from "./editor.ts";
import { useLab } from "./useLab.ts";

const lab = useLab();
const {
  phase,
  activity,
  support,
  terminal,
  running,
  measurements,
  runs,
  buildLog,
  envs,
  envId,
  lessons,
  lessonId,
  draft,
  server,
} = lab;

const panels = [
  { id: "output", label: "出力" },
  { id: "terminal", label: "端末" },
  { id: "build", label: "ビルドログ" },
  { id: "measure", label: "計測" },
];
const panel = shallowRef("output");
// 端末は一度開いたら出しっぱなしにする (xterm を作り直すと画面が消える)
const terminalOpened = shallowRef(false);
const copied = shallowRef(false);

const status = computed(() => {
  switch (phase.value) {
    case "checking":
      return { text: "ブラウザを調べています", tone: "working" };
    case "unsupported":
      return { text: "このブラウザでは動きません", tone: "error" };
    case "booting":
      return { text: "Linux を起動しています", tone: "working" };
    case "busy":
      return { text: activity.value, tone: "working" };
    case "ready":
      return { text: "準備できました", tone: "ok" };
    case "failed":
      return { text: "起動に失敗しました", tone: "error" };
    default:
      return phase.value satisfies never;
  }
});

const canRun = computed(
  () => draft.value !== undefined && phase.value !== "unsupported" && phase.value !== "failed",
);

const notices = computed(() => [
  ...(support.value?.problems ?? []),
  ...(support.value !== undefined && !support.value.crossOriginIsolated
    ? ["cross-origin isolated でないため 1 CPU で動きます"]
    : []),
]);

const selectPanel = (id: string): void => {
  panel.value = id;
  if (id === "terminal") {
    terminalOpened.value = true;
  }
};

const run = (): void => {
  if (canRun.value) {
    panel.value = "output";
    void lab.run();
  }
};

const onRunInput = (event: Event): void => {
  if (event.target instanceof HTMLInputElement) {
    lab.setRun(event.target.value);
  }
};

const onCommandKey = (event: KeyboardEvent): void => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    run();
  }
};

// エディタの外にいても ⌘/Ctrl+Enter で実行する。エディタが受け取った分は defaultPrevented になっている
const onGlobalKey = (event: KeyboardEvent): void => {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.defaultPrevented) {
    event.preventDefault();
    run();
  }
};

const copyReport = async (): Promise<void> => {
  await lab.copyReport();
  copied.value = true;
};

onMounted(() => {
  window.addEventListener("keydown", onGlobalKey);
  void lab.start();
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onGlobalKey);
});
</script>

<template>
  <div class="app">
    <header class="bar">
      <h1 class="brand">prayglound</h1>
      <label class="field">
        <span class="label">環境</span>
        <select v-model="envId" class="select">
          <option v-for="spec in envs" :key="spec.id" :value="spec.id">{{ spec.title }}</option>
        </select>
      </label>
      <label class="field">
        <span class="label">例</span>
        <select v-model="lessonId" class="select" :disabled="lessons.length === 0">
          <option v-if="lessons.length === 0" value="">この環境の例はまだない</option>
          <option v-for="lesson in lessons" :key="lesson.id" :value="lesson.id">{{
            lesson.title
          }}</option>
        </select>
      </label>
      <span class="status" :data-tone="status.tone" role="status">{{ status.text }}</span>
      <button v-if="running !== undefined" type="button" class="button" @click="lab.stop">
        止める
      </button>
      <button type="button" class="button primary" :disabled="!canRun" @click="run">
        実行 <kbd class="kbd">⌘/Ctrl ↵</kbd>
      </button>
    </header>

    <ul v-if="notices.length > 0" class="notices">
      <li v-for="notice in notices" :key="notice">{{ notice }}</li>
    </ul>

    <main class="workspace">
      <section aria-label="例のファイル" class="card editor">
        <p v-if="draft === undefined" class="empty"
        >この環境の例はまだありません。端末から使えます</p>
        <EditorPane
          v-else
          class="files"
          :files="draft.files"
          :revision="draft.revision"
          :server="server ?? null"
          :create-editor
          @edit="lab.edit"
          @run="run"
        />
        <div v-if="draft !== undefined" class="command">
          <span aria-hidden="true" class="prompt">$</span>
          <input
            aria-label="実行するコマンド"
            class="input"
            type="text"
            :value="draft.run"
            autocapitalize="off"
            autocomplete="off"
            spellcheck="false"
            @input="onRunInput"
            @keydown="onCommandKey"
          >
          <button type="button" class="button" :disabled="!draft.edited" @click="lab.reset"
          >元に戻す</button>
        </div>
      </section>

      <section aria-label="結果" class="card output">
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
            class="button small"
            @click="lab.clearRuns"
          >出力を消す</button>
        </div>
        <div class="panel" role="tabpanel">
          <RunOutput v-show="panel === 'output'" class="fill" :entries="runs" />
          <div v-show="panel === 'terminal'" class="fill">
            <p v-if="terminal === undefined" class="empty"
            >Linux が起動すると、ここで Debian の端末が使えます</p>
            <TerminalView v-else-if="terminalOpened" :port="terminal" />
          </div>
          <pre v-show="panel === 'build'" class="fill log">{{
            buildLog === "" ? "環境のビルドログがここに出ます" : buildLog
          }}</pre>
          <div v-show="panel === 'measure'" class="fill measure">
            <table v-if="measurements.length > 0" class="table">
              <thead>
                <tr>
                  <th scope="col">段階</th>
                  <th scope="col">秒</th>
                  <th scope="col">メモ</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in measurements" :key="m.id">
                  <td>{{ m.label }}</td>
                  <td class="number">{{ (m.ms / 1000).toFixed(2) }}</td>
                  <td>{{ m.note }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else class="empty">起動、ビルド、実行にかかった時間がここに並びます</p>
            <button
              v-if="measurements.length > 0"
              type="button"
              class="button small"
              @click="copyReport"
            >{{ copied ? "コピーしました" : "計測結果をコピー" }}</button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100dvh;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 8px 16px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}
.brand {
  margin: 0 8px 0 0;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.field {
  display: flex;
  gap: 6px;
  align-items: center;
}
.label {
  color: var(--fg-muted);
  font-size: 0.75rem;
}
.select,
.input {
  min-height: 36px;
  padding: 0 8px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--editor-bg);
  color: var(--fg);
  font: inherit;
  font-size: 0.875rem;
}
.status {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  margin-inline-start: auto;
  color: var(--fg-muted);
  font-size: 0.8125rem;

  &::before {
    content: "";
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--fg-muted);
  }
  &[data-tone="ok"]::before {
    background: var(--success);
  }
  &[data-tone="error"] {
    color: var(--danger);
  }
  &[data-tone="error"]::before {
    background: var(--danger);
  }
  &[data-tone="working"]::before {
    background: var(--accent);
    animation: pulse 1s ease-in-out infinite alternate;
  }
}
@keyframes pulse {
  to {
    opacity: 0.3;
  }
}
.button {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  color: var(--fg);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  &.primary {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  &.small {
    min-height: 28px;
    padding: 0 10px;
    font-size: 0.75rem;
  }
}
.kbd {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  opacity: 0.8;
}
.notices {
  margin: 0;
  padding: 6px 16px;
  list-style: none;
  background: var(--warning-bg);
  color: var(--warning-fg);
  font-size: 0.8125rem;
}
.workspace {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  min-height: 0;
  padding: 12px;
}
.card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--editor-bg);
}
.files {
  flex: 1;
  min-height: 0;
}
.command {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px;
  border-top: 1px solid var(--border);

  & .input {
    flex: 1;
    min-width: 0;
    font-family: var(--font-mono);
  }
}
.prompt {
  color: var(--fg-muted);
  font-family: var(--font-mono);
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
.head {
  display: flex;
  gap: 8px;
  align-items: center;
  padding-inline-end: 8px;
  border-block-end: 1px solid var(--border);

  & .head-tabs {
    flex: 1;
    border-block-end: 0;
  }
}
.log {
  margin: 0;
  padding: 8px 12px;
  overflow: auto;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.measure {
  overflow: auto;
  padding: 8px 12px;
}
.table {
  width: 100%;
  margin-bottom: 8px;
  border-collapse: collapse;
  font-size: 0.8125rem;

  & th,
  & td {
    padding: 4px 8px;
    border-bottom: 1px solid var(--border);
    text-align: left;
  }
  & .number {
    font-variant-numeric: tabular-nums;
  }
}
.empty {
  margin: 0;
  padding: 12px;
  color: var(--fg-muted);
  font-size: 0.875rem;
}

@media (width < 900px) {
  .app {
    height: auto;
    min-height: 100dvh;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 60dvh 50dvh;
    padding: 8px;
  }
  .status {
    order: 10;
    inline-size: 100%;
    margin-inline-start: 0;
  }
}
</style>
