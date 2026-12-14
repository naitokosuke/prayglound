/**
 * パイプにつないだ言語サーバと JSON-RPC のメッセージをやりとりする
 *
 * LSP の読み書き (Content-Length の区切り) は LSP 公式の vscode-jsonrpc に任せる
 * vscode-jsonrpc は使う前に実行環境ごとの入口を読み込む決まりなので、その入口を呼び出し側から受け取る
 * ブラウザは vscode-jsonrpc/browser、Node は vscode-jsonrpc/node を渡す
 */
import {
  Disposable,
  type Message,
  type RAL,
  type ReadableStreamMessageReader,
  type WriteableStreamMessageWriter,
} from "vscode-jsonrpc";
import type { PipeProcess, Unsubscribe } from "../core/environment.ts";

/** vscode-jsonrpc の実行環境ごとの入口のうち、ここで使うもの */
export interface JsonRpcPlatform {
  readonly ReadableStreamMessageReader: typeof ReadableStreamMessageReader;
  readonly WriteableStreamMessageWriter: typeof WriteableStreamMessageWriter;
}

/** JSON の文字列でメッセージを運ぶ口。LSP の Content-Length ヘッダは含めない */
export interface JsonMessagePort {
  send(message: string): void;
  subscribe(listener: (message: string) => void): Unsubscribe;
}

/** 起きない出来事の購読 */
const never = (): Disposable => Disposable.create(() => {});

const afterExit = async (proc: PipeProcess, active: () => boolean, listener: () => void) => {
  await proc.ended;
  if (active()) {
    listener();
  }
};

/** プロセスが終わったら一度だけ呼ぶ */
const onExit =
  (proc: PipeProcess) =>
  (listener: () => void): Disposable => {
    let active = true;
    void afterExit(proc, () => active, listener);
    return Disposable.create(() => {
      active = false;
    });
  };

const isMessage = (value: unknown): value is Message =>
  typeof value === "object" &&
  value !== null &&
  "jsonrpc" in value &&
  typeof value.jsonrpc === "string";

const readable = (proc: PipeProcess): RAL.ReadableStream => ({
  onData: (listener) => Disposable.create(proc.onStdout(listener)),
  onClose: onExit(proc),
  onEnd: onExit(proc),
  onError: never,
});

const writable = (proc: PipeProcess): RAL.WritableStream => ({
  onClose: onExit(proc),
  onEnd: onExit(proc),
  onError: never,
  write: (data) => proc.write(data),
  end: () => {
    void proc.closeStdin();
  },
});

/** 言語サーバの標準入出力を、vscode-jsonrpc のメッセージの読み書きにする */
export const languageServerStreams = (
  proc: PipeProcess,
  rpc: JsonRpcPlatform,
): { reader: ReadableStreamMessageReader; writer: WriteableStreamMessageWriter } => ({
  reader: new rpc.ReadableStreamMessageReader(readable(proc)),
  writer: new rpc.WriteableStreamMessageWriter(writable(proc)),
});

/** 言語サーバの標準入出力を、JSON の文字列を運ぶ口にする */
export const languageServerPort = (proc: PipeProcess, rpc: JsonRpcPlatform): JsonMessagePort => {
  const { reader, writer } = languageServerStreams(proc, rpc);
  const listeners = new Set<(message: string) => void>();
  reader.listen((message) => {
    const text = JSON.stringify(message);
    for (const listener of listeners) {
      listener(text);
    }
  });
  return {
    send: (message) => {
      const parsed: unknown = JSON.parse(message);
      if (isMessage(parsed)) {
        void writer.write(parsed);
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
