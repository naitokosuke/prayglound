import { expect, test } from "vite-plus/test";
import {
  checkExpect,
  type LessonSpec,
  lessonScript,
  summarize,
  validateLessonSpec,
} from "./lesson-spec.ts";

const lesson: LessonSpec = {
  id: "demo",
  title: "demo",
  env: "tool",
  files: ["a.txt"],
  run: "tool a.txt",
  summary: { label: "件数", pattern: /count: (\d+)/u },
  expect: { summary: "3" },
};

const out = (stdout: string, stderr = "") => ({ stdout, stderr });

test("正しい宣言には間違いがない", () => {
  expect(validateLessonSpec(lesson)).toEqual([]);
});

test("id、ファイル名、run、要約の宣言漏れを見つける", () => {
  const bad: LessonSpec = {
    id: "Demo",
    title: "demo",
    env: "tool",
    files: ["../a", "b", "b"],
    run: " ",
    expect: { summary: "3" },
  };
  expect(validateLessonSpec(bad)).toHaveLength(5);
});

test("例のディレクトリで run を実行する", () => {
  expect(lessonScript(lesson)).toBe("cd /home/user/lessons/demo && tool a.txt");
});

test("出力から要約を拾う", () => {
  expect(summarize(lesson, out("...\ncount: 3\n"))).toBe("3");
  expect(summarize(lesson, out("nothing", "count: 3"))).toBe("");
  expect(summarize({ ...lesson, summary: undefined }, out("count: 3"))).toBeUndefined();
  const fromStderr: LessonSpec = {
    ...lesson,
    summary: { label: "数", pattern: /count: (\d+)/u, stream: "stderr" },
  };
  expect(summarize(fromStderr, out("count: 1", "count: 2"))).toBe("2");
});

test("期待との違いを返す", () => {
  expect(checkExpect(lesson, { exitCode: 0, stdout: "count: 3", stderr: "" })).toEqual([]);
  expect(checkExpect(lesson, { exitCode: 1, stdout: "count: 4", stderr: "" })).toHaveLength(2);
  expect(
    checkExpect({ ...lesson, expect: { exitCode: 1 } }, { exitCode: 1, stdout: "", stderr: "" }),
  ).toEqual([]);
});
