/**
 * コードエディタの接続口
 *
 * 画面はこの型だけを通してエディタを使う。CodeMirror や Monaco の名前はここに出てこない
 * 実装は src/ui/editor/<ライブラリ>/ に置き、外の lib を import してよいのはそこだけにする (lint が強制する)
 * どの実装を使うかは src/app/editor.ts の 1 行で決める
 */

/** 購読をやめる関数 */
export type Unsubscribe = () => void;

/** エディタで開く 1 つのファイル */
export interface EditorDocument {
  /** ファイル名。色分けの言語もここから決める */
  readonly path: string;
  readonly text: string;
}

/**
 * 言語サーバとのあいだで JSON-RPC のメッセージを 1 つずつ運ぶ口
 *
 * メッセージは JSON の文字列そのもので、LSP の Content-Length ヘッダは含めない
 */
export interface MessageTransport {
  send(message: string): void;
  subscribe(listener: (message: string) => void): Unsubscribe;
}

/** エディタにつなぐ言語サーバ */
export interface LanguageServerBinding {
  readonly transport: MessageTransport;
  /** ファイルを置いているディレクトリの file: URI。ファイルの URI はここに path を足したものになる */
  readonly rootUri: string;
  /** このサーバに渡すファイルなら LSP の languageId を返す。渡さないなら undefined */
  readonly languageId: (path: string) => string | undefined;
}

/** エディタの中で押したキーから呼ぶ操作 */
export interface EditorCommands {
  /** Mod-Enter で実行する */
  readonly run: () => void;
}

/**
 * コードエディタ
 *
 * ファイルの組を持ち、そのうち 1 つを見せる。書き換えは onChange で返し、中身は呼び出し側が持つ
 */
export interface CodeEditor {
  /** ファイルの組を入れ替える。同じ path のファイルも中身を置き換え、取り消しの履歴は消える */
  load(documents: readonly EditorDocument[]): void;
  /** 見せるファイルを替える。組にない path なら何もしない */
  show(path: string): void;
  /** 書き換えを受け取る */
  onChange(listener: (path: string, text: string) => void): Unsubscribe;
  /** 言語サーバをつなぐ。つなぎ直すと前のサーバは外れる。言語サーバ用の部品はここで初めて読み込んでよい */
  connect(server: LanguageServerBinding): Promise<void>;
  /** 言語サーバを外す。つないでいなければ何もしない */
  disconnect(): void;
  focus(): void;
  destroy(): void;
}

/** host の中にエディタを作る。実装の lib はここで初めて読み込んでよい */
export type CreateEditor = (host: HTMLElement, commands: EditorCommands) => Promise<CodeEditor>;
