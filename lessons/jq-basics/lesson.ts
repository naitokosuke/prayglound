import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const jqBasics: LessonSpec = {
  id: "jq-basics",
  title: "jq で JSON を絞り込む",
  description: "JSON から条件に合うものを選んで数える",
  env: "jq",
  files: ["people.json", "adults.jq"],
  run: "jq -r -f adults.jq people.json",
  summary: { label: "大人の人数", pattern: /^adults: (\d+)$/mu },
  expect: { exitCode: 0, summary: "2" },
};
