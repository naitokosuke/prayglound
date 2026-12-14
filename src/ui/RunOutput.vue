<script setup lang="ts" vapor>
// 実行ごとの出力の並び。標準エラーは色を変える。新しい出力が来たら下までついていく
import { nextTick, useTemplateRef, watch } from "vue";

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
const list = useTemplateRef<HTMLDivElement>("list");

const result = (entry: OutputEntry): string => {
  if (entry.exitCode === undefined) {
    return "実行中";
  }
  const seconds = ((entry.ms ?? 0) / 1000).toFixed(2);
  return entry.exitCode === null
    ? `止めました · ${seconds} 秒`
    : `終了コード ${String(entry.exitCode)} · ${seconds} 秒`;
};

const tone = (entry: OutputEntry): string =>
  entry.exitCode === undefined ? "running" : entry.exitCode === 0 ? "ok" : "error";

watch(
  () => entries,
  async () => {
    const element = list.value;
    if (element === null) {
      return;
    }
    // 読み返すために上へ戻っているあいだは動かさない
    const following = element.scrollHeight - element.scrollTop - element.clientHeight < 48;
    await nextTick();
    if (following) {
      element.scrollTop = element.scrollHeight;
    }
  },
);
</script>

<template>
  <div ref="list" class="list">
    <p v-if="entries.length === 0" class="empty">実行すると、ここに出力が出ます</p>
    <article v-for="entry in entries" :key="entry.id" class="entry">
      <header class="head">
        <code class="command">$ {{ entry.command }}</code>
        <span class="result" :data-tone="tone(entry)">{{ result(entry) }}</span>
      </header>
      <pre class="out"><span
        v-for="chunk in entry.chunks"
        :key="chunk.id"
        :class="chunk.stream"
      >{{ chunk.text }}</span></pre>
      <p v-if="entry.note !== ''" class="note">{{ entry.note }}</p>
    </article>
  </div>
</template>

<style scoped>
.list {
  height: 100%;
  overflow: auto;
  padding: 8px 12px;
}
.empty {
  color: var(--fg-muted);
  font-size: 0.875rem;
}
.entry {
  & + .entry {
    margin-block-start: 12px;
    padding-block-start: 12px;
    border-block-start: 1px dashed var(--border);
  }
}
.head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}
.command {
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  word-break: break-all;
}
.result {
  font-size: 0.75rem;
  color: var(--fg-muted);

  &[data-tone="ok"] {
    color: var(--success);
  }
  &[data-tone="error"] {
    color: var(--danger);
  }
}
.out {
  margin: 6px 0 0;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}
.stderr {
  color: var(--danger);
}
.note {
  margin: 4px 0 0;
  color: var(--fg-muted);
  font-size: 0.75rem;
}
</style>
