import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const rubyPatternMatch: LessonSpec = {
  id: "ruby-pattern-match",
  title: "Ruby のパターンマッチで図形を見分ける",
  description: "Data で作った図形を case/in で分け、面積のいちばん大きいものを探す",
  env: "ruby",
  files: ["shapes.rb"],
  run: "ruby shapes.rb",
  summary: { label: "いちばん大きい図形", pattern: /^largest: (\w+)$/mu },
  expect: { exitCode: 0, summary: "Rect" },
};
