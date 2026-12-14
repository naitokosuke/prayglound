// smoke の一部。例の環境に言語サーバがあれば、画面のエディタと同じように起動して話しかける
// 例のファイルごとに診断を問い合わせ (textDocument/diagnostic)、宣言の expect.diagnostics と突き合わせる
// 診断が出たところで hover を問い合わせ、型の説明が返るかも確かめる
import * as rpc from "vscode-jsonrpc/node";
import type { Environment } from "../src/core/environment.ts";
import {
  type EnvSpec,
  type LanguageServerSpec,
  languageIdOf,
  languageServerScript,
} from "../src/core/env-spec.ts";
import { type LessonSpec, lessonDir } from "../src/core/lesson-spec.ts";
import { languageServerStreams } from "../src/runtime/language-server.ts";

interface Position {
  readonly line: number;
  readonly character: number;
}

interface DiagnosticReport {
  readonly kind: string;
  readonly items?: readonly {
    readonly code?: number | string;
    readonly range: { start: Position };
  }[];
}

interface Hover {
  readonly contents: string | { readonly value: string } | readonly unknown[];
}

/** サーバが答えないときに待つ時間 (ミリ秒) */
const TIMEOUT = 120_000;

const within = <T>(promise: Promise<T>, label: string): Promise<T> =>
  Promise.race([
    promise,
    new Promise<never>((_resolve, reject) => {
      setTimeout(() => {
        reject(new Error(`${label} に答えがない`));
      }, TIMEOUT).unref();
    }),
  ]);

const hoverText = (hover: Hover | null): string => {
  if (hover === null) {
    return "";
  }
  const { contents } = hover;
  if (typeof contents === "string") {
    return contents;
  }
  return "value" in contents ? contents.value : JSON.stringify(contents);
};

/** 1 つのファイルの診断のコードと、最初の診断の位置の hover */
const inspect = async (
  connection: rpc.MessageConnection,
  uri: string,
): Promise<{ codes: string[]; hover: string | undefined }> => {
  const report = await within(
    connection.sendRequest<DiagnosticReport>("textDocument/diagnostic", { textDocument: { uri } }),
    `${uri} の診断`,
  );
  const items = report.items ?? [];
  const first = items.at(0);
  const hover =
    first === undefined
      ? undefined
      : hoverText(
          await within(
            connection.sendRequest<Hover | null>("textDocument/hover", {
              textDocument: { uri },
              position: first.range.start,
            }),
            `${uri} の hover`,
          ),
        );
  return { codes: items.map((item) => String(item.code)), hover };
};

/** 言語サーバを例のディレクトリで起動し、initialize まで済ませる */
const connect = async (
  guest: Environment,
  spec: EnvSpec,
  server: LanguageServerSpec,
  dir: string,
) => {
  const proc = await guest.spawnPipes(["/bin/sh", "-c", languageServerScript(spec, server, dir)]);
  proc.onStderr(() => {});
  const { reader, writer } = languageServerStreams(proc, rpc);
  const connection = rpc.createMessageConnection(reader, writer);
  connection.listen();
  const close = (): void => {
    connection.dispose();
    proc.kill();
  };
  try {
    const capabilities = {
      textDocument: { diagnostic: {}, hover: { contentFormat: ["markdown"] } },
    };
    const params = { processId: null, rootUri: `file://${dir}/`, capabilities };
    await within(connection.sendRequest("initialize", params), "initialize");
    await connection.sendNotification("initialized", {});
  } catch (error) {
    close();
    throw error;
  }
  return { connection, close };
};

/** ファイルを開かせて診断のコードを返す。診断があれば hover も確かめる */
const openFile = async (
  connection: rpc.MessageConnection,
  uri: string,
  languageId: string,
  text: string,
): Promise<{ codes: string[]; errors: string[] }> => {
  await connection.sendNotification("textDocument/didOpen", {
    textDocument: { uri, languageId, version: 1, text },
  });
  const found = await inspect(connection, uri);
  if (found.hover !== undefined) {
    console.log(`  hover: ${found.hover.replaceAll(/\s+/gu, " ").slice(0, 80)}`);
  }
  return {
    codes: found.codes,
    errors: found.hover === "" ? [`${uri} の診断の位置で hover が空`] : [],
  };
};

/** 言語サーバに例のファイルを開かせ、診断と hover を確かめる。間違いを返す */
export const checkLanguageServer = async (
  guest: Environment,
  spec: EnvSpec,
  lesson: LessonSpec,
  read: (name: string) => Promise<string>,
): Promise<string[]> => {
  const server = spec.languageServer;
  if (server === undefined) {
    return [];
  }
  const t0 = performance.now();
  const dir = lessonDir(lesson);
  const codes: string[] = [];
  const errors: string[] = [];
  try {
    const { connection, close } = await connect(guest, spec, server, dir);
    try {
      for (const name of lesson.files) {
        const languageId = languageIdOf(server, name);
        if (languageId !== undefined) {
          // ファイルは 1 つずつ開く (ゲストのサーバを混ませない)
          const uri = `file://${dir}/${name}`;
          // oxlint-disable-next-line no-await-in-loop
          const text = await read(name);
          // oxlint-disable-next-line no-await-in-loop
          const opened = await openFile(connection, uri, languageId, text);
          codes.push(...opened.codes);
          errors.push(...opened.errors);
        }
      }
    } finally {
      close();
    }
  } catch (error) {
    errors.push(`言語サーバ ${String(error)}`);
  }
  const expected = [...(lesson.expect?.diagnostics ?? [])].toSorted();
  const actual = codes.toSorted();
  console.log(
    `  言語サーバ: ${((performance.now() - t0) / 1000).toFixed(2)} 秒、診断 [${actual.join(", ")}]`,
  );
  if (actual.join() !== expected.join()) {
    errors.push(`診断が [${actual.join(", ")}] (期待は [${expected.join(", ")}])`);
  }
  return errors.map((error) => `${lesson.id}: ${error}`);
};
