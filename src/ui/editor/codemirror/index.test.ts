// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vite-plus/test";
import { editorContract, fakeDiagnosticServer } from "../contract.ts";
import { createCodeMirrorEditor } from "./index.ts";

editorContract(createCodeMirrorEditor);

const hosts: HTMLElement[] = [];
afterEach(() => {
  for (const host of hosts.splice(0)) {
    host.remove();
  }
});

test("問い合わせで受け取った型エラーに下線を引く", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  const editor = await createCodeMirrorEditor(host, { run: () => {} });
  editor.load([{ path: "main.ts", text: "const a: number = '1';" }]);
  await editor.connect({
    transport: fakeDiagnosticServer().transport,
    rootUri: "file:///home/user/lessons/a/",
    languageId: () => "typescript",
  });
  await vi.waitFor(() => {
    expect(host.querySelector(".cm-lintRange-error")?.textContent).toBe("const");
  });
  editor.destroy();
});

interface Message {
  readonly id?: number;
  readonly method?: string;
  readonly params?: { readonly textDocument?: { readonly uri?: string } };
}

// テストの中のまねなので、JSON-RPC のメッセージかだけを見る
const isMessage = (value: unknown): value is Message =>
  typeof value === "object" && value !== null && "jsonrpc" in value;

/** 開いたファイルに、行全体を指すつもりで end を行末より先にした診断を送る言語サーバのまね (Perl Navigator がこう送る) */
const fakePushServer = () => {
  const listeners = new Set<(message: string) => void>();
  const deliver = (message: unknown): void => {
    queueMicrotask(() => {
      for (const listener of listeners) {
        listener(JSON.stringify(message));
      }
    });
  };
  return {
    send: (message: string): void => {
      const request: unknown = JSON.parse(message);
      if (!isMessage(request)) {
        return;
      }
      if (request.method === "initialize" && request.id !== undefined) {
        deliver({
          jsonrpc: "2.0",
          id: request.id,
          result: { capabilities: { textDocumentSync: 2 } },
        });
      }
      if (request.method === "textDocument/didOpen") {
        const range = { start: { line: 1, character: 0 }, end: { line: 1, character: 500 } };
        deliver({
          jsonrpc: "2.0",
          method: "textDocument/publishDiagnostics",
          params: {
            uri: request.params?.textDocument?.uri,
            diagnostics: [
              { range, severity: 1, message: "Syntax: Global symbol", source: "perlnavigator" },
            ],
          },
        });
      }
    },
    subscribe: (listener: (message: string) => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

test("届いた診断の範囲が行末を超えていても、行末までに下線を引く", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  hosts.push(host);
  const editor = await createCodeMirrorEditor(host, { run: () => {} });
  editor.load([{ path: "report.pl", text: "use strict;\nprint $totl;\n" }]);
  await editor.connect({
    transport: fakePushServer(),
    rootUri: "file:///home/user/lessons/perl-typo/",
    languageId: () => "perl",
  });
  await vi.waitFor(() => {
    expect(host.querySelector(".cm-lintRange-error")?.textContent).toBe("print $totl;");
  });
  editor.destroy();
});
