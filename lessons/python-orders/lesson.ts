import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const pythonOrders: LessonSpec = {
  id: "python-orders",
  title: "Python で注文を集計する",
  description: "注文を SQLite に入れ、金額を Decimal で正確に合計する",
  env: "python",
  files: ["orders.json", "orders.py"],
  run: "python3 orders.py orders.json",
  summary: { label: "合計金額", pattern: /^total: (\S+)$/mu },
  expect: { exitCode: 0, summary: "3.30" },
};
