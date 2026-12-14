// smoke の一部。例の環境に言語サーバがあれば、画面のエディタと同じように起動して話しかける
// 例のファイルごとに診断を受け取り、宣言の expect.diagnostics と突き合わせる
// 診断は、問い合わせに答えるサーバ (diagnosticProvider がある) には問い合わせ (textDocument/diagnostic)、
// ほかはサーバから届くもの (textDocument/publishDiagnostics) を待つ
// 診断が出たところ (範囲の真ん中) で hover を問い合わせ、説明が返るかも確かめる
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

interface Diagnostic {
  readonly code?: number | string;
  readonly source?: string;
  readonly range: { readonly start: Position; readonly end: Position };
}

interface DiagnosticReport {
  readonly kind: string;
  readonly items?: readonly Diagnostic[];
}

interface Hover {
  readonly contents: string | { readonly value: string } | readonly unknown[];
}

/** サーバが答えないときに待つ時間 (ミリ秒) */
const TIMEOUT = 120_000;

/**
 * 届いた診断が落ち着いたとみなす、次の診断が届かない時間 (ミリ秒)
 * 送ってくるサーバは、開いた直後に空の診断を送り、lint を終えてからもう一度送ることがある
 */
const QUIET = 5000;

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

/**
 * hover を問い合わせる位置。診断の範囲の真ん中
 * 範囲の始まりは記号のことがある (ShellCheck の SC2086 は $name の $ から始まる)
 */
const middleOf = ({ start, end }: Diagnostic["range"]): Position =>
  start.line === end.line
    ? { line: start.line, character: Math.floor((start.character + end.character) / 2) }
    : start;

/** 診断のコード。コードのないサーバ (Perl Navigator など) は出どころ */
const codeOf = (item: Diagnostic): string => String(item.code ?? item.source);

/** サーバから届く診断を、ファイルごとに落ち着くまで待てるようにする */
const pushedDiagnostics = (connection: rpc.MessageConnection) => {
  const latest = new Map<string, readonly Diagnostic[]>();
  const listeners = new Map<string, () => void>();
  connection.onNotification(
    "textDocument/publishDiagnostics",
    (params: { uri: string; diagnostics: readonly Diagnostic[] }) => {
      latest.set(params.uri, params.diagnostics);
      listeners.get(params.uri)?.();
    },
  );
  /** 最初の診断が届き、そのあと QUIET のあいだ届かなくなったら、最後に届いたものを返す */
  const settled = (uri: string): Promise<readonly Diagnostic[]> =>
    new Promise((resolve) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const arrived = (): void => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          listeners.delete(uri);
          resolve(latest.get(uri) ?? []);
        }, QUIET);
      };
      listeners.set(uri, arrived);
      if (latest.has(uri)) {
        arrived();
      }
    });
  return { settled };
};

type Pushed = ReturnType<typeof pushedDiagnostics>;

/** 1 つのファイルの診断と、最初の診断の位置の hover */
const inspect = async (
  connection: rpc.MessageConnection,
  uri: string,
  pushed: Pushed | undefined,
): Promise<{ codes: string[]; hover: string | undefined }> => {
  const items =
    pushed === undefined
      ? ((
          await within(
            connection.sendRequest<DiagnosticReport>("textDocument/diagnostic", {
              textDocument: { uri },
            }),
            `${uri} の診断`,
          )
        ).items ?? [])
      : await within(pushed.settled(uri), `${uri} の診断`);
  const first = items.at(0);
  const hover =
    first === undefined
      ? undefined
      : hoverText(
          await within(
            connection.sendRequest<Hover | null>("textDocument/hover", {
              textDocument: { uri },
              position: middleOf(first.range),
            }),
            `${uri} の hover`,
          ),
        );
  return { codes: items.map((item) => codeOf(item)), hover };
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
  const pushed = pushedDiagnostics(connection);
  connection.listen();
  const close = (): void => {
    connection.dispose();
    proc.kill();
  };
  try {
    const capabilities = {
      textDocument: {
        diagnostic: {},
        publishDiagnostics: {},
        hover: { contentFormat: ["markdown"] },
      },
    };
    const params = { processId: null, rootUri: `file://${dir}/`, capabilities };
    const result = await within(
      connection.sendRequest<{ capabilities: { diagnosticProvider?: unknown } }>(
        "initialize",
        params,
      ),
      "initialize",
    );
    await connection.sendNotification("initialized", {});
    // 問い合わせに答えるサーバには問い合わせる。ほかは届くのを待つ
    const pull = result.capabilities.diagnosticProvider !== undefined;
    return { connection, close, pushed: pull ? undefined : pushed };
  } catch (error) {
    close();
    throw error;
  }
};

/** ファイルを開かせて診断のコードを返す。診断があれば hover も確かめる */
const openFile = async (
  connection: rpc.MessageConnection,
  pushed: Pushed | undefined,
  expectHover: boolean,
  uri: string,
  languageId: string,
  text: string,
): Promise<{ codes: string[]; errors: string[] }> => {
  await connection.sendNotification("textDocument/didOpen", {
    textDocument: { uri, languageId, version: 1, text },
  });
  const found = await inspect(connection, uri, pushed);
  if (found.hover !== undefined) {
    console.log(`  hover: ${found.hover.replaceAll(/\s+/gu, " ").slice(0, 80)}`);
  }
  return {
    codes: found.codes,
    errors:
      found.hover === undefined || (found.hover !== "") === expectHover
        ? []
        : [
            expectHover
              ? `${uri} の診断の位置で hover が空`
              : `${uri} の診断の位置で hover が出た (宣言の expect.hover を外す)`,
          ],
  };
};

type Session = Awaited<ReturnType<typeof connect>>;

/** 例のファイルのうち、サーバの言語のものを 1 つずつ開く (ゲストのサーバを混ませない) */
const openLessonFiles = async (
  { connection, pushed }: Session,
  server: LanguageServerSpec,
  lesson: LessonSpec,
  read: (name: string) => Promise<string>,
): Promise<{ codes: string[]; errors: string[] }> => {
  const dir = lessonDir(lesson);
  const codes: string[] = [];
  const errors: string[] = [];
  for (const name of lesson.files) {
    const languageId = languageIdOf(server, name);
    if (languageId !== undefined) {
      // oxlint-disable-next-line no-await-in-loop
      const text = await read(name);
      // oxlint-disable-next-line no-await-in-loop
      const opened = await openFile(
        connection,
        pushed,
        lesson.expect?.hover ?? true,
        `file://${dir}/${name}`,
        languageId,
        text,
      );
      codes.push(...opened.codes);
      errors.push(...opened.errors);
    }
  }
  return { codes, errors };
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
  const codes: string[] = [];
  const errors: string[] = [];
  try {
    const session = await connect(guest, spec, server, lessonDir(lesson));
    try {
      const opened = await openLessonFiles(session, server, lesson, read);
      codes.push(...opened.codes);
      errors.push(...opened.errors);
    } finally {
      session.close();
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
