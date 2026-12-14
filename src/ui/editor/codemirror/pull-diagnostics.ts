// 言語サーバに問い合わせて (textDocument/diagnostic) 型エラーなどを受け取り、エディタに出す
// @codemirror/lsp-client はサーバから届く診断 (publishDiagnostics) しか扱わない
// TypeScript 7 の言語サーバのように問い合わせにだけ答えるサーバのために、LSPClient の拡張として足す
import { type Diagnostic, setDiagnostics } from "@codemirror/lint";
import { type LSPClientExtension, LSPPlugin } from "@codemirror/lsp-client";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

/** LSP の型のうち、ここで使うもの (LSP 3.17 の textDocument/diagnostic) */
interface LspPosition {
  readonly line: number;
  readonly character: number;
}

interface LspDiagnostic {
  readonly range: { readonly start: LspPosition; readonly end: LspPosition };
  readonly severity?: number;
  readonly code?: number | string;
  readonly source?: string;
  readonly message: string;
}

type DocumentDiagnosticReport =
  | { readonly kind: "full"; readonly items: readonly LspDiagnostic[] }
  | { readonly kind: "unchanged" };

/** 打ち終えてから問い合わせるまでの待ち時間 (ミリ秒) */
const DELAY = 500;

const SEVERITY: Record<number, Diagnostic["severity"]> = { 1: "error", 2: "warning", 3: "info" };

const toDiagnostic = (plugin: LSPPlugin, item: LspDiagnostic): Diagnostic | undefined => {
  try {
    const map = (position: LspPosition): number =>
      plugin.unsyncedChanges.mapPos(plugin.fromPosition(position, plugin.syncedDoc));
    const source = [item.source, item.code].filter((part) => part !== undefined).join(" ");
    return {
      from: map(item.range.start),
      to: map(item.range.end),
      severity: SEVERITY[item.severity ?? 1] ?? "hint",
      message: item.message,
      ...(source === "" ? {} : { source }),
    };
  } catch {
    // 書き換えで範囲がなくなった診断は捨てる。次の問い合わせで正しい位置が届く
    return undefined;
  }
};

class PullDiagnostics {
  /** 書き換えるたびに増やす。古い問い合わせの答えは捨てる */
  #revision = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  readonly #view: EditorView;

  constructor(view: EditorView) {
    this.#view = view;
    this.#schedule(0);
  }

  update(update: ViewUpdate): void {
    if (update.docChanged) {
      this.#revision += 1;
      this.#schedule(DELAY);
    }
  }

  destroy(): void {
    this.#revision += 1;
    clearTimeout(this.#timer);
  }

  #schedule(delay: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      void this.#pull();
    }, delay);
  }

  async #pull(): Promise<void> {
    const plugin = LSPPlugin.get(this.#view);
    if (plugin === null) {
      return;
    }
    await plugin.client.initializing;
    if (plugin.client.serverCapabilities?.diagnosticProvider === undefined) {
      return;
    }
    const revision = this.#revision;
    plugin.client.sync();
    const report = await plugin.client
      .request<{ textDocument: { uri: string } }, DocumentDiagnosticReport>(
        "textDocument/diagnostic",
        { textDocument: { uri: plugin.uri } },
      )
      .catch(() => null);
    if (report?.kind !== "full" || revision !== this.#revision) {
      return;
    }
    const diagnostics = report.items
      .map((item) => toDiagnostic(plugin, item))
      .filter((diagnostic) => diagnostic !== undefined);
    this.#view.dispatch(setDiagnostics(this.#view.state, diagnostics));
  }
}

/** LSPClient の extensions に足す */
export const pullDiagnostics = (): LSPClientExtension => ({
  clientCapabilities: {
    textDocument: { diagnostic: { dynamicRegistration: false, relatedDocumentSupport: false } },
  },
  editorExtension: ViewPlugin.define((view) => new PullDiagnostics(view)),
});
