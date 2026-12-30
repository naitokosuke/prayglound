import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const shellQuote: LessonSpec = {
  id: "shell-quote",
  title: "引用し忘れを ShellCheck で見つける",
  description: "変数を引用し忘れると、空白を含む値が分かれる。ShellCheck は動かす前に見つける",
  env: "shell",
  files: ["backup.sh"],
  run: "shellcheck backup.sh",
  summary: { label: "警告", pattern: /\b(SC\d{4})\b/u },
  expect: { exitCode: 1, summary: "SC2086", diagnostics: ["SC2086"] },
};
