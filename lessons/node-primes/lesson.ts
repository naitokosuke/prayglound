import type { LessonSpec } from "../../src/core/lesson-spec.ts";

/** TypeScript のまま node で動かし、素数を数える */
export const nodePrimes: LessonSpec = {
  id: "node-primes",
  title: "TypeScript で素数を数える",
  env: "node",
  files: ["primes.ts"],
  run: "node primes.ts",
  summary: { label: "素数の数", pattern: /^primes: (\d+)$/mu },
  expect: { exitCode: 0, summary: "25" },
};
