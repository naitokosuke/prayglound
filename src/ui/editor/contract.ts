// CodeEditor の約束を確かめるテスト。実装ごとに createEditor を渡して同じテストを流す
// 実装を差し替えたら、新しい実装でもこれが通ることを確かめる
import { afterEach, expect, test } from "vite-plus/test";
import type { CodeEditor, CreateEditor, MessageTransport } from "./editor.ts";

interface Opened {
  readonly host: HTMLElement;
  readonly editor: CodeEditor;
  /** 受け取った書き換え。ファイル名と全文 */
  readonly changes: [string, string][];
  /** run が呼ばれた回数 */
  readonly runs: () => number;
}

type Open = () => Promise<Opened>;

/** 実装が文字を受け取る要素。キー入力はここに送る */
const input = (host: HTMLElement): HTMLElement => {
  const active = document.activeElement;
  if (active instanceof HTMLElement && host.contains(active)) {
    return active;
  }
  const found = host.querySelector<HTMLElement>("[contenteditable='true'], textarea");
  if (found === null) {
    throw new Error("文字を受け取る要素がない");
  }
  return found;
};

const press = ({ host, editor }: Opened, init: KeyboardEventInit): void => {
  editor.focus();
  input(host).dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
  );
};

const tab = (opened: Opened): void => {
  press(opened, { key: "Tab", code: "Tab" });
};

const tabIndents = (open: Open): void => {
  test("Tab で字下げし、書き換えをファイル名と全文で知らせる", async () => {
    const opened = await open();
    opened.editor.load([
      { path: "main.py", text: "print(1)" },
      { path: "util.py", text: "x = 1" },
    ]);
    tab(opened);
    expect(opened.changes).toHaveLength(1);
    const [path, text] = opened.changes[0] ?? [];
    expect(path).toBe("main.py");
    expect(text).toMatch(/^\s+print\(1\)$/u);
  });
};

const switchingKeepsEdits = (open: Open): void => {
  test("ファイルを切り替えても、それぞれの書き換えは残る", async () => {
    const opened = await open();
    const { editor, changes } = opened;
    editor.load([
      { path: "a.sh", text: "echo a" },
      { path: "b.sh", text: "echo b" },
    ]);
    tab(opened);
    editor.show("b.sh");
    tab(opened);
    editor.show("a.sh");
    tab(opened);
    expect(changes.map(([path]) => path)).toEqual(["a.sh", "b.sh", "a.sh"]);
    // a.sh は 2 回字下げしたので、1 回目より長い
    expect(changes[2]?.[1].length ?? 0).toBeGreaterThan(changes[0]?.[1].length ?? 0);
    expect(changes[2]?.[1].trim()).toBe("echo a");
  });
};

const reloadReplaces = (open: Open): void => {
  test("load し直すと中身を入れ替え、以前の書き換えは捨てる", async () => {
    const opened = await open();
    opened.editor.load([{ path: "a.jq", text: ".a" }]);
    tab(opened);
    opened.editor.load([{ path: "b.jq", text: ".b" }]);
    tab(opened);
    expect(opened.changes.at(-1)?.[0]).toBe("b.jq");
    expect(opened.changes.at(-1)?.[1].trim()).toBe(".b");
  });
};

const modEnterRuns = (open: Open): void => {
  test("⌘/Ctrl+Enter で run を呼び、文字は入れない", async () => {
    const opened = await open();
    opened.editor.load([{ path: "a.pl", text: "print 1;" }]);
    const mac = /Mac|iPhone|iPad/u.test(navigator.platform);
    press(opened, { key: "Enter", code: "Enter", metaKey: mac, ctrlKey: !mac });
    expect(opened.runs()).toBe(1);
    expect(opened.changes).toHaveLength(0);
  });
};

const unsubscribeStops = (open: Open): void => {
  test("onChange の解除後は知らせない", async () => {
    const opened = await open();
    let count = 0;
    const stop = opened.editor.onChange(() => {
      count += 1;
    });
    opened.editor.load([{ path: "a.txt", text: "a" }]);
    stop();
    tab(opened);
    expect(count).toBe(0);
  });
};

/** 送ったメッセージと、いま購読している数を数える口 */
const fakeTransport = () => {
  const sent: string[] = [];
  let listeners = 0;
  const transport: MessageTransport = {
    send: (message) => {
      sent.push(message);
    },
    subscribe: () => {
      listeners += 1;
      return () => {
        listeners -= 1;
      };
    },
  };
  return { transport, sent, listeners: () => listeners };
};

const connectsServer = (open: Open): void => {
  test("言語サーバにつなぐと initialize を送り、外すと購読をやめる", async () => {
    const { editor } = await open();
    editor.load([{ path: "main.py", text: "print(1)" }]);
    const fake = fakeTransport();
    await editor.connect({
      transport: fake.transport,
      rootUri: "file:///home/user/lessons/a/",
      languageId: (path) => (path.endsWith(".py") ? "python" : undefined),
    });
    const first: unknown = JSON.parse(fake.sent.at(0) ?? "{}");
    expect(first).toMatchObject({ jsonrpc: "2.0", method: "initialize" });
    expect(fake.listeners()).toBe(1);
    editor.disconnect();
    expect(fake.listeners()).toBe(0);
  });
};

const destroyRemoves = (open: Open): void => {
  test("destroy すると host から取り除く", async () => {
    const { host, editor } = await open();
    editor.load([{ path: "a.txt", text: "a" }]);
    expect(host.childElementCount).toBeGreaterThan(0);
    editor.destroy();
    expect(host.childElementCount).toBe(0);
  });
};

/** 実装ごとに呼ぶ。ブラウザに近い環境 (jsdom など) で動かす */
export const editorContract = (createEditor: CreateEditor): void => {
  const opened: Opened[] = [];
  const open: Open = async () => {
    const host = document.createElement("div");
    document.body.append(host);
    let runs = 0;
    const editor = await createEditor(host, {
      run: () => {
        runs += 1;
      },
    });
    const changes: [string, string][] = [];
    editor.onChange((path, text) => {
      changes.push([path, text]);
    });
    const result = { host, editor, changes, runs: () => runs };
    opened.push(result);
    return result;
  };
  afterEach(() => {
    for (const { host, editor } of opened.splice(0)) {
      editor.destroy();
      host.remove();
    }
  });
  for (const check of [
    tabIndents,
    switchingKeepsEdits,
    reloadReplaces,
    modEnterRuns,
    unsubscribeStops,
    connectsServer,
    destroyRemoves,
  ]) {
    check(open);
  }
};
