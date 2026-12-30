import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const shellWords: LessonSpec = {
  id: "shell-words",
  title: "シェルで単語を数える",
  description: "文章の単語を数え、よく出る単語を並べる",
  env: "shell",
  files: ["poem.txt", "count.sh"],
  run: "bash count.sh poem.txt",
  summary: { label: "単語の数", pattern: /^words: (\d+)$/mu },
  expect: { exitCode: 0, summary: "21" },
};
