// 言語サーバに問い合わせて (textDocument/diagnostic) 型エラーなどを受け取り、エディタに出す
// @codemirror/lsp-client はサーバから届く診断 (publishDiagnostics) しか扱わない
// TypeScript 7 の言語サーバのように問い合わせにだけ答えるサーバのために、LSPClient の拡張として足す
import { setDiagnostics } from "@codemirror/lint";
import { type LSPClientExtension, LSPPlugin } from "@codemirror/lsp-client";
import { type EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";
import { type LspDiagnostic, toDiagnostics } from "./lsp-diagnostics.ts";

type DocumentDiagnosticReport =
  | { readonly kind: "full"; readonly items: readonly LspDiagnostic[] }
  | { readonly kind: "unchanged" };

/** 打ち終えてから問い合わせるまでの待ち時間 (ミリ秒) */
const DELAY = 500;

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
    this.#view.dispatch(setDiagnostics(this.#view.state, toDiagnostics(plugin, report.items)));
  }
}

/** LSPClient の extensions に足す */
export const pullDiagnostics = (): LSPClientExtension => ({
  clientCapabilities: {
    textDocument: { diagnostic: { dynamicRegistration: false, relatedDocumentSupport: false } },
  },
  editorExtension: ViewPlugin.define((view) => new PullDiagnostics(view)),
});
