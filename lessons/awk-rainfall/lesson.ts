import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const awkRainfall: LessonSpec = {
  id: "awk-rainfall",
  title: "AWK で降水量を棒グラフにする",
  description: "月ごとの降水量を # の棒にして、いちばん雨の多い月を探す",
  env: "awk",
  files: ["rain.tsv", "bars.awk"],
  run: "awk -f bars.awk rain.tsv",
  summary: { label: "雨の多い月", pattern: /^wettest: (\S+)$/mu },
  expect: { exitCode: 0, summary: "10月" },
};
