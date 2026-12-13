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
  expect(summarize(lesson, "...\ncount: 3\n")).toBe("3");
  expect(summarize(lesson, "nothing")).toBe("");
  expect(summarize({ ...lesson, summary: undefined }, "count: 3")).toBeUndefined();
});

test("期待との違いを返す", () => {
  expect(checkExpect(lesson, { exitCode: 0, stdout: "count: 3" })).toEqual([]);
  expect(checkExpect(lesson, { exitCode: 1, stdout: "count: 4" })).toHaveLength(2);
  expect(checkExpect({ ...lesson, expect: { exitCode: 1 } }, { exitCode: 1, stdout: "" })).toEqual(
    [],
  );
});
