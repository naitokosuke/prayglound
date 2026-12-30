import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const sqliteSales: LessonSpec = {
  id: "sqlite-sales",
  title: "SQLite のウィンドウ関数で売上を追う",
  description: "店ごとの売上の累計と順位を、ウィンドウ関数で 1 つの問い合わせにする",
  env: "sqlite",
  files: ["sales.sql"],
  run: "sqlite3 :memory: < sales.sql",
  summary: { label: "売上 1 位の店", pattern: /^top: (\S+)$/mu },
  expect: { exitCode: 0, summary: "南店" },
};
