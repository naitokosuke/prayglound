import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const perlScores: LessonSpec = {
  id: "perl-scores",
  title: "Perl で CSV を集計する",
  description: "CSV を読んで合計と平均を出す",
  env: "perl",
  files: ["scores.csv", "total.pl"],
  run: "perl total.pl scores.csv",
  summary: { label: "合計点", pattern: /^total: (\d+)$/mu },
  expect: { exitCode: 0, summary: "342" },
};
