import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const bunTypeError: LessonSpec = {
  id: "bun-type-error",
  title: "型エラーで止まるのを見る",
  description: "型エラーがあると、bun --check は動かす前に止まる",
  env: "bun",
  files: ["greet.ts"],
  run: "bun --check greet.ts",
  summary: { label: "型エラー", pattern: /error (TS\d+)/u, stream: "stderr" },
  expect: { exitCode: 1, summary: "TS2322", diagnostics: ["2322"] },
};
