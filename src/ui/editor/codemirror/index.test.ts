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
