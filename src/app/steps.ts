import type { Environment, PipeProcess, TerminalSession } from "../core/environment.ts";
import { writeTextFile } from "../core/environment.ts";
import { type EnvSpec, installScript } from "../core/env-spec.ts";
import {
  checkExpect,
  type LessonSpec,
  lessonDir,
  lessonScript,
  summarize,
} from "../core/lesson-spec.ts";
import type { Persistence } from "../runtime/unkernel.ts";
import { browserAssetSource } from "./assets.ts";
import type { Recorder, Stream } from "./recorder.ts";
import type { Draft } from "./useDraft.ts";

// Linux の中で行う作業の 1 つずつ。順番待ちと画面の状態は useLab が持つ

export const now = (): number => performance.now();
const PERSISTENCE_NOTE: Record<Persistence, string> = {
  persistent: "変更を IndexedDB に保存",
  snapshot: "別のタブが使用中のため保存なし",
  none: "保存なし",
};

/** パイプで実行し、出力を流しながら標準出力の全体も返す */
const runScript = async (
  env: Environment,
  script: string,
  write: (stream: Stream, text: string) => void,
  started?: (proc: PipeProcess) => void,
): Promise<{ code: number | null; stdout: string }> => {
  const proc = await env.spawnPipes(["/bin/sh", "-c", script]);
  started?.(proc);
  const out = new TextDecoder();
  const err = new TextDecoder();
  let stdout = "";
  proc.onStdout((bytes) => {
    const text = out.decode(bytes, { stream: true });
    stdout += text;
    write("stdout", text);
  });
  proc.onStderr((bytes) => {
    write("stderr", err.decode(bytes, { stream: true }));
  });
  await proc.closeStdin();
  return { code: await proc.ended, stdout };
};

/** 環境を組み立てる。組み立て済みなら確かめるだけ。組み立てられたら true */
export const installEnv = async (
  env: Environment,
  spec: EnvSpec,
  { record, appendBuild }: Recorder,
): Promise<boolean> => {
  appendBuild(`$ ${spec.title} を組み立てる\n`);
  const t0 = now();
  const { code, stdout } = await runScript(env, installScript(spec), (_stream, text) => {
    appendBuild(text);
  });
  const note = stdout.includes("組み立て済み") ? "組み立て済みを確認しただけ" : "取得と展開";
  record(`${spec.title} の組み立て`, now() - t0, `${note}、終了コード ${String(code)}`);
  return code === 0;
};

/** 写しのファイルを置いて実行し、出力と要約と期待との違いを記録する */
export const runLesson = async (
  env: Environment,
  lesson: LessonSpec,
  draft: Draft,
  recorder: Recorder,
  started: (proc: PipeProcess) => void,
): Promise<void> => {
  await Promise.all(
    draft.files.map((file) =>
      writeTextFile(env, `${lessonDir(lesson)}/${file.name}`, file.content),
    ),
  );
  const run = recorder.startRun(lesson.title, draft.run);
  const t0 = now();
  const { code, stdout } = await runScript(
    env,
    lessonScript({ ...lesson, run: draft.run }),
    (stream, text) => {
      recorder.appendRun(run, stream, text);
    },
    started,
  );
  const ms = now() - t0;
  const summary = summarize(lesson, stdout);
  const label = lesson.summary?.label ?? "要約";
  const expectation = draft.edited
    ? []
    : checkExpect(lesson, { exitCode: code, stdout }).map((error) => `期待と違う: ${error}`);
  const notes = [
    ...(summary === undefined ? [] : [`${label} ${summary === "" ? "不明" : summary}`]),
    ...expectation,
  ];
  recorder.finishRun(run, { exitCode: code, ms, note: notes.join("、") });
  const extra = [`終了コード ${String(code)}`, ...(draft.edited ? ["書き換えて実行"] : [])];
  recorder.record(lesson.title, ms, [...notes, ...extra].join("、"));
};

/** Linux を起動して端末を開く。起動と最初のコマンドの時間を記録する */
export const startLinux = async (
  persistent: boolean,
  record: Recorder["record"],
): Promise<{ env: Environment; terminal: TerminalSession }> => {
  const t0 = now();
  // unkernel は 1 MB を超える。最初の描画を待たせないよう、使うときに読み込む
  const { bootUnkernel } = await import("../runtime/unkernel.ts");
  const { env, persistence } = await bootUnkernel({
    distro: `${import.meta.env.BASE_URL}distros/debian.erofs`,
    persistent,
    assetSource: browserAssetSource,
  });
  record("Linux の起動", now() - t0, PERSISTENCE_NOTE[persistence]);
  const t1 = now();
  await env.exec(["/bin/true"]);
  record("最初のコマンド", now() - t1);
  return { env, terminal: await env.openTerminal({ cols: 100, rows: 30 }) };
};
