import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const goTypeError: LessonSpec = {
  id: "go-type-error",
  title: "Go のコンパイラが型の間違いを止める",
  description: "int を string の変数に入れると、動かす前にコンパイラが見つける",
  env: "go",
  files: ["total.go"],
  run: "go run total.go",
  summary: {
    label: "入れようとした型",
    pattern: /cannot use .* as (\w+) value/u,
    stream: "stderr",
  },
  expect: { exitCode: 1, summary: "string" },
};
