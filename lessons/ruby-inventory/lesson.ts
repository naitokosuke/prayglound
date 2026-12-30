import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const rubyInventory: LessonSpec = {
  id: "ruby-inventory",
  title: "Ruby で在庫を集計する",
  description: "YAML の在庫を Struct に読み、分類ごとの金額を group_by と sum で出す",
  env: "ruby",
  files: ["stock.yml", "inventory.rb"],
  run: "ruby inventory.rb stock.yml",
  summary: { label: "在庫の金額", pattern: /^total: (\d+)$/mu },
  expect: { exitCode: 0, summary: "3670" },
};
