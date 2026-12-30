<script setup lang="ts" vapor>
import AppIcon from "../ui/AppIcon.vue";
import type { LanguageServerBinding } from "../ui/editor/editor.ts";
import EditorPane from "../ui/EditorPane.vue";
import HueBadge from "../ui/HueBadge.vue";
import { createEditor } from "./editor.ts";
import type { Draft } from "./useDraft.ts";

const { badge, title, description, serverState, draft, server, running, canRun } = defineProps<{
  badge: { readonly label: string; readonly hue: number } | null;
  title: string;
  description: string;
  serverState: "none" | "starting" | "connected";
  draft: Draft | null;
  server: LanguageServerBinding | null;
  running: boolean;
  canRun: boolean;
}>();
const emit = defineEmits<{
  edit: [name: string, content: string];
  "set-run": [command: string];
  run: [];
  stop: [];
  reset: [];
}>();

const edit = (name: string, content: string): void => {
  emit("edit", name, content);
};

const run = (): void => {
  emit("run");
};

const stop = (): void => {
  emit("stop");
};

const reset = (): void => {
  emit("reset");
};

const onRunInput = (event: Event): void => {
  if (event.target instanceof HTMLInputElement) {
    emit("set-run", event.target.value);
  }
};

const onCommandKey = (event: KeyboardEvent): void => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    run();
  }
};
</script>

<template>
  <section aria-label="エディタ" class="card">
    <div class="lesson">
      <HueBadge v-if="badge !== null" :label="badge.label" :hue="badge.hue" />
      <div class="about">
        <h1 class="lesson-title">{{ title }}</h1>
        <p class="lesson-text">{{ description }}</p>
      </div>
      <span v-if="serverState !== 'none'" class="chip" :data-state="serverState">
        {{ serverState === "connected" ? "言語サーバ接続中" : "言語サーバ起動中" }}
      </span>
    </div>
    <p v-if="draft === null" class="empty"
    >この言語の例はまだありません。「端末」タブから直接使えます</p>
    <EditorPane
      v-else
      class="files"
      :files="draft.files"
      :revision="draft.revision"
      :server
      :create-editor
      @edit="edit"
      @run="run"
    />
    <div v-if="draft !== null" class="command">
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
      <button
        type="button"
        aria-label="元に戻す"
        class="ghost square"
        title="元に戻す"
        :disabled="!draft.edited"
        @click="reset"
      >
        <AppIcon name="reset" />
      </button>
      <button v-if="running" type="button" class="stop" @click="stop">
        <AppIcon filled name="stop" />
        止める
      </button>
      <button type="button" class="run" :disabled="!canRun" @click="run">
        <AppIcon filled name="play" />
        実行
        <kbd class="kbd">⌘↵</kbd>
      </button>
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
.lesson {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 14px;
  border-block-end: 1px solid var(--border);
  background: var(--surface);
}
.about {
  flex: 1;
  min-width: 0;
}
.lesson-title {
  margin: 0;
  overflow: hidden;
  font-size: 0.875rem;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lesson-text {
  margin: 0;
  overflow: hidden;
  color: var(--fg-muted);
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chip {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--surface-raised);
  color: var(--fg-muted);
  font-size: 0.6875rem;

  &::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
    animation: pulse 900ms ease-in-out infinite alternate;
  }
  &[data-state="connected"]::before {
    background: var(--success);
    animation: none;
  }
}
@keyframes pulse {
  to {
    opacity: 0.3;
    scale: 0.7;
  }
}
.files {
  flex: 1;
  min-height: 0;
}
.command {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 8px 8px 14px;
  border-block-start: 1px solid var(--border);
  background: var(--surface);
}
.prompt {
  color: var(--accent);
  font-family: var(--font-mono);
  font-weight: 700;
}
.input {
  flex: 1;
  min-width: 0;
  min-height: 34px;
  padding: 0 4px;
  border: 0;
  outline: none;
  background: none;
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
}
.command:focus-within {
  box-shadow: inset 0 1px 0 var(--accent);
}
.run,
.stop {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  min-height: 34px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-small);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 650;
  cursor: pointer;
}
.run {
  background: linear-gradient(135deg, var(--accent), var(--accent-alt));
  color: var(--on-accent);
  box-shadow: 0 2px 10px var(--accent-soft);
  transition:
    filter 120ms,
    translate 120ms;

  &:hover:not(:disabled) {
    filter: brightness(1.08);
  }
  &:active:not(:disabled) {
    translate: 0 1px;
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
}
.stop {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  min-height: 34px;
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-small);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 650;
  cursor: pointer;
}
.kbd {
  padding: 0 5px;
  border-radius: 4px;
  background: color-mix(in oklch, var(--on-accent) 22%, transparent);
  font-family: var(--font-sans);
  font-size: 0.6875rem;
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
.empty {
  margin: 0;
  padding: 16px;
  color: var(--fg-muted);
  font-size: 0.8125rem;
}

@media (width < 900px) {
  .kbd {
    display: none;
  }
}
</style>
