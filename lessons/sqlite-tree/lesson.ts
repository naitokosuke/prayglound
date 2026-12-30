import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const sqliteTree: LessonSpec = {
  id: "sqlite-tree",
  title: "SQLite の再帰 CTE で組織をたどる",
  description: "上司を指すだけの表から、再帰 CTE で階層と深さを求める",
  env: "sqlite",
  files: ["staff.sql"],
  run: "sqlite3 :memory: < staff.sql",
  summary: { label: "階層の深さ", pattern: /^depth: (\d+)$/mu },
  expect: { exitCode: 0, summary: "3" },
};
