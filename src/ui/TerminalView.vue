<script setup lang="ts" vapor>
// xterm.js で端末を描く。つなぐ先は write と onOutput を持つものなら何でもよい
// xterm は約 500 kB あり、端末を開くまで要らないので、表示するときに読み込む
import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";

export interface TerminalPort {
  onOutput(listener: (bytes: Uint8Array) => void): () => void;
  write(data: string): Promise<void>;
  resize(size: { cols: number; rows: number }): void;
}

const { port } = defineProps<{ port: TerminalPort }>();
const host = useTemplateRef<HTMLDivElement>("host");

let disposed = false;
let cleanup: (() => void) | undefined;

const loadXterm = () =>
  Promise.all([
    import("@xterm/xterm"),
    import("@xterm/addon-fit"),
    import("@xterm/xterm/css/xterm.css"),
  ]);

onMounted(async () => {
  const [{ Terminal }, { FitAddon }] = await loadXterm();
  const element = host.value;
  if (disposed || element === null) {
    return;
  }
  const terminal = new Terminal({
    convertEol: false,
    cursorBlink: true,
    fontFamily: '"JetBrains Mono", ui-monospace, "SF Mono", SFMono-Regular, Menlo, monospace',
    fontSize: 13,
    lineHeight: 1.25,
    theme: {
      background: "#0a0b0e",
      foreground: "#e6e8ee",
      cursor: "#a99bff",
      selectionBackground: "#3a3470",
    },
  });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.open(element);
  fit.fit();
  const size = fit.proposeDimensions();
  if (size !== undefined) {
    port.resize(size);
  }
  const stop = port.onOutput((bytes) => {
    terminal.write(bytes);
  });
  terminal.onData((data) => {
    void port.write(data).catch((error: unknown) => {
      console.error(error);
    });
  });
  terminal.onResize(({ cols, rows }) => {
    port.resize({ cols, rows });
  });
  const observer = new ResizeObserver(() => {
    fit.fit();
  });
  observer.observe(element);
  terminal.focus();
  cleanup = () => {
    stop();
    observer.disconnect();
    terminal.dispose();
  };
});

onBeforeUnmount(() => {
  disposed = true;
  cleanup?.();
});
</script>

<template>
  <div ref="host" class="terminal" />
</template>

<style scoped>
.terminal {
  width: 100%;
  height: 100%;
  min-height: 320px;
  padding: 10px 4px 4px 12px;
  background: var(--terminal-bg);
}
</style>
