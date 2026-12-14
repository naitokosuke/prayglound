import { shallowRef, watch } from "vue";
import { findEnv } from "../core/catalog.ts";
import { type Environment, type PipeProcess, writeTextFile } from "../core/environment.ts";
import { languageIdOf, languageServerScript } from "../core/env-spec.ts";
import { type LessonSpec, lessonDir } from "../core/lesson-spec.ts";
import type { LanguageServerBinding } from "../ui/editor/editor.ts";
import { catalog } from "./catalog.ts";
import type { Draft } from "./useDraft.ts";

type Enqueue = (label: string, task: (env: Environment) => Promise<void>) => Promise<void>;
type EnsureEnv = (env: Environment, id: string) => Promise<boolean>;
type Prepare = (lesson: LessonSpec) => Promise<Draft>;

/** 例のファイルを置き、例のディレクトリで言語サーバを起動する。言語サーバのない環境なら undefined */
const launch = async (
  env: Environment,
  lesson: LessonSpec,
  prepare: Prepare,
): Promise<{ proc: PipeProcess; binding: LanguageServerBinding } | undefined> => {
  const spec = findEnv(catalog, lesson.env);
  const declared = spec?.languageServer;
  if (spec === undefined || declared === undefined) {
    return undefined;
  }
  // ほかのファイルを読むサーバのために、例のファイルを先に置く
  const draft = await prepare(lesson);
  const dir = lessonDir(lesson);
  await Promise.all(
    draft.files.map((file) => writeTextFile(env, `${dir}/${file.name}`, file.content)),
  );
  // LSP の読み書きは言語サーバのある環境でしか要らないので、起動するときに読み込む
  const [proc, rpc, { languageServerPort }] = await Promise.all([
    env.spawnPipes(["/bin/sh", "-c", languageServerScript(spec, declared, dir)]),
    import("vscode-jsonrpc/browser"),
    import("../runtime/language-server.ts"),
  ]);
  // サーバの記録は読まないが、溜まらないように受け取って捨てる
  proc.onStderr(() => {});
  const binding: LanguageServerBinding = {
    transport: languageServerPort(proc, rpc),
    rootUri: `file://${dir}/`,
    languageId: (path) => languageIdOf(declared, path),
  };
  return { proc, binding };
};

/**
 * 選んだ例の環境に言語サーバがあれば、例のディレクトリで起動してエディタにつなぐ
 * 例を替えると前のサーバを止め、新しい例のディレクトリで起動し直す
 */
export const useLanguageServer = (
  enqueue: Enqueue,
  ensureEnv: EnsureEnv,
  prepare: Prepare,
  appendBuild: (text: string) => void,
) => {
  const server = shallowRef<LanguageServerBinding>();
  let running: PipeProcess | undefined;
  /** 例を替えるたびに増やす。起動中に替わったら、起動したサーバを止める */
  let generation = 0;

  const watchExit = async (proc: PipeProcess): Promise<void> => {
    const code = await proc.ended;
    if (running === proc) {
      appendBuild(`\n言語サーバが終了しました (終了コード ${String(code)})\n`);
    }
  };

  const start = (lesson: LessonSpec | undefined): void => {
    generation += 1;
    running?.kill();
    running = undefined;
    server.value = undefined;
    if (lesson === undefined || findEnv(catalog, lesson.env)?.languageServer === undefined) {
      return;
    }
    const current = generation;
    void enqueue("言語サーバを起動しています", async (env) => {
      if (current !== generation || !(await ensureEnv(env, lesson.env))) {
        return;
      }
      const started = await launch(env, lesson, prepare);
      if (current !== generation) {
        started?.proc.kill();
      } else if (started !== undefined) {
        running = started.proc;
        void watchExit(started.proc);
        server.value = started.binding;
      }
    });
  };

  /** 選んでいる例を見張り、そのたびに起動し直す。環境のビルドを順番待ちに入れてから呼ぶ */
  const follow = (lesson: () => LessonSpec | undefined): void => {
    watch(lesson, start, { immediate: true });
  };

  return { server, follow };
};
