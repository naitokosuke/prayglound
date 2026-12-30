import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const pythonTypeError: LessonSpec = {
  id: "python-type-error",
  title: "型エラーを ty で見つける",
  description: "型注釈と合わない代入を、ty check は動かす前に見つける",
  env: "python",
  files: ["greet.py"],
  run: "ty check greet.py",
  summary: { label: "型エラー", pattern: /error\[([a-z-]+)\]/u },
  expect: { exitCode: 1, summary: "invalid-assignment", diagnostics: ["invalid-assignment"] },
};
