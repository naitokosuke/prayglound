import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const awkAccessLog: LessonSpec = {
  id: "awk-access-log",
  title: "AWK でアクセスログを集計する",
  description: "ステータスごとの件数を連想配列で数え、失敗したリクエストを拾う",
  env: "awk",
  files: ["access.log", "stats.awk"],
  run: "awk -f stats.awk access.log",
  summary: { label: "失敗したリクエスト", pattern: /^failed: (\d+)$/mu },
  expect: { exitCode: 0, summary: "5" },
};
