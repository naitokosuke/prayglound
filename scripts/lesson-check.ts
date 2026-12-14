// smoke の一部。例のファイルを置いて実行し、宣言の期待と突き合わせる
// 環境に言語サーバがあれば、エディタと同じように診断と hover も確かめる
import { readFile } from "node:fs/promises";
import { type Environment, sh, writeTextFile } from "../src/core/environment.ts";
import type { EnvSpec } from "../src/core/env-spec.ts";
import {
  checkExpect,
  type LessonSpec,
  lessonDir,
  lessonScript,
  summarize,
} from "../src/core/lesson-spec.ts";
import { checkLanguageServer } from "./language-server-check.ts";

const lessonsRoot = new URL("../lessons/", import.meta.url);
const seconds = (t0: number): string => ((performance.now() - t0) / 1000).toFixed(2);

const readLesson = (lesson: LessonSpec, name: string): Promise<string> =>
  readFile(new URL(`${lesson.id}/${name}`, lessonsRoot), "utf8");

const run = async (guest: Environment, lesson: LessonSpec): Promise<string[]> => {
  await Promise.all(
    lesson.files.map(async (name) => {
      await writeTextFile(guest, `${lessonDir(lesson)}/${name}`, await readLesson(lesson, name));
    }),
  );
  const t0 = performance.now();
  const result = await sh(guest, lessonScript(lesson));
  const summary = summarize(lesson, result);
  const errors = checkExpect(lesson, result);
  const detail = summary === undefined ? "" : `、${lesson.summary?.label ?? "要約"} ${summary}`;
  console.log(`${lesson.title}: ${seconds(t0)} 秒${detail}、終了コード ${String(result.exitCode)}`);
  if (errors.length > 0) {
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
  }
  return errors.map((error) => `${lesson.id}: ${error}`);
};

/** 例を実行し、言語サーバがあれば診断も確かめる。期待と違うところを返す */
export const checkLesson = async (
  guest: Environment,
  spec: EnvSpec,
  lesson: LessonSpec,
): Promise<string[]> => [
  ...(await run(guest, lesson)),
  ...(await checkLanguageServer(guest, spec, lesson, (name) => readLesson(lesson, name))),
];
