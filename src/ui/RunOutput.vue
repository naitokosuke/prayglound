<script setup lang="ts" vapor>
import { nextTick, shallowRef, useTemplateRef, watch } from "vue";
import AppIcon from "./AppIcon.vue";

export interface OutputEntry {
  readonly id: number;
  readonly title: string;
  readonly command: string;
  readonly chunks: readonly {
    readonly id: number;
    readonly stream: "stdout" | "stderr";
    readonly text: string;
  }[];
  /** 終わるまで undefined。シグナルで終わったら null */
  readonly exitCode: number | null | undefined;
  readonly ms: number | undefined;
  readonly note: string;
}

const { entries } = defineProps<{ entries: readonly OutputEntry[] }>();
defineSlots<{ empty(): unknown }>();

const FOLLOW_MARGIN = 48;
const list = useTemplateRef<HTMLDivElement>("list");
const copiedId = shallowRef<number>();

const seconds = (entry: OutputEntry): string => `${((entry.ms ?? 0) / 1000).toFixed(2)} 秒`;

const result = (entry: OutputEntry): string => {
  if (entry.exitCode === undefined) {
    return "実行中";
  }
  return entry.exitCode === null ? "停止" : `exit ${String(entry.exitCode)}`;
};

const tone = (entry: OutputEntry): string =>
  entry.exitCode === undefined ? "running" : entry.exitCode === 0 ? "ok" : "error";

const copy = async (event: MouseEvent): Promise<void> => {
  const { currentTarget } = event;
  if (!(currentTarget instanceof HTMLButtonElement)) {
    return;
  }
  const id = Number(currentTarget.dataset["id"]);
  const entry = entries.find((candidate) => candidate.id === id);
  if (entry !== undefined) {
    await navigator.clipboard.writeText(entry.chunks.map((chunk) => chunk.text).join(""));
    copiedId.value = id;
  }
};

watch(
  () => entries,
  async () => {
    const element = list.value;
    if (element === null) {
      return;
    }
    const following =
      element.scrollHeight - element.scrollTop - element.clientHeight < FOLLOW_MARGIN;
    await nextTick();
    if (following) {
      element.scrollTop = element.scrollHeight;
    }
  },
);
</script>

<template>
  <div ref="list" class="list">
    <div v-if="entries.length === 0" class="empty"><slot name="empty" /></div>
    <article v-for="entry in entries" :key="entry.id" class="entry" :data-tone="tone(entry)">
      <header class="head">
        <code class="command"><span aria-hidden="true" class="prompt">$</span>{{
            entry.command
          }}</code>
        <span v-if="entry.exitCode !== undefined" class="time">{{ seconds(entry) }}</span>
        <span class="result">{{ result(entry) }}</span>
        <button
          type="button"
          class="copy"
          :data-id="entry.id"
          :aria-label="copiedId === entry.id ? 'コピーしました' : '出力をコピー'"
          :title="copiedId === entry.id ? 'コピーしました' : '出力をコピー'"
          @click="copy"
        >
          <AppIcon :name="copiedId === entry.id ? 'check' : 'copy'" />
        </button>
      </header>
      <pre v-if="entry.chunks.length > 0" class="out"><span
        v-for="chunk in entry.chunks"
        :key="chunk.id"
        :class="chunk.stream"
      >{{ chunk.text }}</span></pre>
      <p v-else-if="entry.exitCode !== undefined" class="silent">出力はありません</p>
      <p v-if="entry.note !== ''" class="note">{{ entry.note }}</p>
    </article>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  overflow: auto;
  padding: 12px;
}
.empty {
  display: grid;
  flex: 1;
  place-items: center;
}
.entry {
  flex: none;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-small);
  background: var(--surface);
}
.head {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px 6px 6px 12px;
  border-block-end: 1px solid var(--border);
  background: var(--surface-raised);
}
.command {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.prompt {
  margin-inline-end: 8px;
  color: var(--accent);
  font-weight: 700;
}
.time {
  color: var(--fg-subtle);
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}
.result {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 600;

  .entry[data-tone="ok"] & {
    background: var(--success-soft);
    color: var(--success);
  }
  .entry[data-tone="error"] & {
    background: var(--danger-soft);
    color: var(--danger);
  }
}
.copy {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: var(--radius-small);
  background: none;
  color: var(--fg-subtle);
  cursor: pointer;

  &:hover {
    background: var(--surface-hover);
    color: var(--fg);
  }
}
.out {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}
.stderr {
  color: var(--danger);
}
.silent {
  margin: 0;
  padding: 10px 12px;
  color: var(--fg-subtle);
  font-size: 0.75rem;
}
.note {
  margin: 0;
  padding: 6px 12px;
  border-block-start: 1px dashed var(--border);
  color: var(--fg-muted);
  font-size: 0.75rem;
}
</style>
