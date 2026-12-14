import * as rpc from "vscode-jsonrpc/node";
import { expect, test, vi } from "vite-plus/test";
import type { OutputListener, PipeProcess } from "../core/environment.ts";
import { languageServerPort } from "./language-server.ts";

/** 書いたものを溜め、標準出力を外から流せるプロセス */
const fakeProcess = () => {
  const written: string[] = [];
  const listeners = new Set<OutputListener>();
  const decoder = new TextDecoder();
  const proc: PipeProcess = {
    write: (data) => {
      written.push(typeof data === "string" ? data : decoder.decode(data));
      return Promise.resolve();
    },
    closeStdin: () => Promise.resolve(),
    onStdout: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    onStderr: () => () => {},
    kill: () => {},
    // 終わらないプロセス
    ended: new Promise<number | null>(() => {}),
  };
  const emit = (text: string): void => {
    const bytes = new TextEncoder().encode(text);
    for (const listener of listeners) {
      listener(bytes);
    }
  };
  return { proc, written: () => written.join(""), emit };
};

const frame = (body: string): string =>
  `Content-Length: ${String(new TextEncoder().encode(body).length)}\r\n\r\n${body}`;

test("区切られて届いたメッセージを 1 つの JSON にして渡す", async () => {
  const fake = fakeProcess();
  const port = languageServerPort(fake.proc, rpc);
  const received: unknown[] = [];
  port.subscribe((message) => {
    received.push(JSON.parse(message));
  });
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, result: { text: "型エラー" } });
  const framed = frame(body);
  fake.emit(framed.slice(0, 10));
  fake.emit(framed.slice(10));
  await vi.waitFor(() => {
    expect(received).toEqual([{ jsonrpc: "2.0", id: 1, result: { text: "型エラー" } }]);
  });
});

test("送るメッセージに Content-Length を付けて書く", async () => {
  const fake = fakeProcess();
  const port = languageServerPort(fake.proc, rpc);
  port.send(JSON.stringify({ jsonrpc: "2.0", method: "initialized", params: {} }));
  await vi.waitFor(() => {
    expect(fake.written()).toMatch(/^Content-Length: \d+\r\n\r\n\{/u);
  });
  const [, body = ""] = fake.written().split("\r\n\r\n");
  expect(JSON.parse(body)).toEqual({ jsonrpc: "2.0", method: "initialized", params: {} });
});
