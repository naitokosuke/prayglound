// CodeEditor を CodeMirror 6 で実装する。@codemirror/* を import してよいのはこのディレクトリだけ
import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import type { LSPClient, Transport } from "@codemirror/lsp-client";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import type {
  CodeEditor,
  CreateEditor,
  EditorCommands,
  EditorDocument,
  LanguageServerBinding,
  MessageTransport,
} from "../editor.ts";
import { essentials } from "./essentials.ts";
import { theme } from "./theme.ts";

/** Unsubscribe を返す口を、subscribe と unsubscribe の組を求める CodeMirror の Transport にする */
const toTransport = (transport: MessageTransport): Transport => {
  const subscriptions = new Map<(value: string) => void, () => void>();
  return {
    send: (message) => {
      transport.send(message);
    },
    subscribe: (handler) => {
      subscriptions.set(handler, transport.subscribe(handler));
    },
    unsubscribe: (handler) => {
      subscriptions.get(handler)?.();
      subscriptions.delete(handler);
    },
  };
};

/** 言語サーバの答えを待つ時間 (ミリ秒) */
const REQUEST_TIMEOUT = 30_000;

const joinUri = (root: string, path: string): string =>
  `${root.endsWith("/") ? root : `${root}/`}${path}`;

class CodeMirrorEditor implements CodeEditor {
  readonly #view: EditorView;
  readonly #base: Extension;
  readonly #language = new Compartment();
  readonly #server = new Compartment();
  /** 見せていないファイルの状態。見せているファイルの状態は #view.state が持つ */
  readonly #states = new Map<string, EditorState>();
  readonly #listeners = new Set<(path: string, text: string) => void>();
  #current: string | undefined;
  #binding: LanguageServerBinding | undefined;
  #client: LSPClient | undefined;
  #generation = 0;
  /** connect と disconnect のたびに増える。読み込み中に外されたつなぎ方を捨てる */
  #connection = 0;

  constructor(host: HTMLElement, commands: EditorCommands) {
    const runKey = keymap.of([
      {
        key: "Mod-Enter",
        preventDefault: true,
        run: () => {
          commands.run();
          return true;
        },
      },
    ]);
    const notify = EditorView.updateListener.of((update) => {
      const path = this.#current;
      if (update.docChanged && path !== undefined) {
        const text = update.state.doc.toString();
        for (const listener of this.#listeners) {
          listener(path, text);
        }
      }
    });
    this.#base = [runKey, essentials, theme, notify];
    this.#view = new EditorView({ parent: host, state: this.#createState(undefined, "") });
  }

  load(documents: readonly EditorDocument[]): void {
    this.#generation += 1;
    this.#states.clear();
    for (const document of documents) {
      this.#states.set(document.path, this.#createState(document.path, document.text));
      void this.#loadLanguage(document.path, this.#generation);
    }
    const first = documents.find((document) => document.path === this.#current) ?? documents.at(0);
    this.#current = undefined;
    if (first === undefined) {
      this.#view.setState(this.#createState(undefined, ""));
    } else {
      this.show(first.path);
    }
  }

  show(path: string): void {
    const next = this.#states.get(path);
    if (next === undefined || path === this.#current) {
      return;
    }
    if (this.#current !== undefined) {
      this.#states.set(this.#current, this.#view.state);
    }
    this.#states.delete(path);
    this.#current = path;
    this.#view.setState(next);
  }

  onChange(listener: (path: string, text: string) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  async connect(binding: LanguageServerBinding): Promise<void> {
    this.disconnect();
    const connection = this.#connection;
    // 言語サーバがない環境では要らないので、つなぐときに読み込む
    const [{ LSPClient, languageServerExtensions }, { pullDiagnostics }, { publishDiagnostics }] =
      await Promise.all([
        import("@codemirror/lsp-client"),
        import("./pull-diagnostics.ts"),
        import("./lsp-diagnostics.ts"),
      ]);
    if (connection !== this.#connection) {
      return;
    }
    this.#binding = binding;
    this.#client = new LSPClient({
      rootUri: binding.rootUri,
      // ブラウザの中の Linux で動くサーバは、最初の型チェックに数秒かかる
      timeout: REQUEST_TIMEOUT,
      // 届いた診断は、拡張 (serverDiagnostics) より先にここで受け取り、範囲を行末に丸めて出す
      notificationHandlers: { "textDocument/publishDiagnostics": publishDiagnostics },
      extensions: [...languageServerExtensions(), pullDiagnostics()],
    }).connect(toTransport(binding.transport));
    this.#reconfigureServers();
  }

  disconnect(): void {
    this.#connection += 1;
    this.#client?.disconnect();
    this.#client = undefined;
    this.#binding = undefined;
    this.#reconfigureServers();
  }

  focus(): void {
    this.#view.focus();
  }

  destroy(): void {
    this.#connection += 1;
    this.#client?.disconnect();
    this.#client = undefined;
    this.#listeners.clear();
    this.#view.destroy();
  }

  #reconfigureServers(): void {
    for (const path of this.#paths()) {
      this.#reconfigure(path, this.#server.reconfigure(this.#serverExtension(path)));
    }
  }

  #paths(): string[] {
    return [...this.#states.keys(), ...(this.#current === undefined ? [] : [this.#current])];
  }

  #createState(path: string | undefined, text: string): EditorState {
    return EditorState.create({
      doc: text,
      extensions: [
        this.#base,
        this.#language.of([]),
        this.#server.of(path === undefined ? [] : this.#serverExtension(path)),
      ],
    });
  }

  #serverExtension(path: string): Extension {
    const languageId = this.#binding?.languageId(path);
    if (this.#client === undefined || this.#binding === undefined || languageId === undefined) {
      return [];
    }
    return this.#client.plugin(joinUri(this.#binding.rootUri, path), languageId);
  }

  /** 色分けの言語をファイル名から選び、必要になってから読み込む */
  async #loadLanguage(path: string, generation: number): Promise<void> {
    const description = LanguageDescription.matchFilename(languages, path);
    if (description === null) {
      return;
    }
    const support = await description.load();
    if (generation === this.#generation) {
      this.#reconfigure(path, this.#language.reconfigure(support));
    }
  }

  #reconfigure(path: string, effect: ReturnType<Compartment["reconfigure"]>): void {
    if (path === this.#current) {
      this.#view.dispatch({ effects: effect });
      return;
    }
    const state = this.#states.get(path);
    if (state !== undefined) {
      this.#states.set(path, state.update({ effects: effect }).state);
    }
  }
}

export const createCodeMirrorEditor: CreateEditor = (host, commands) =>
  Promise.resolve(new CodeMirrorEditor(host, commands));
