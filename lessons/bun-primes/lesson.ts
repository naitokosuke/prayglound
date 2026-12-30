import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const bunPrimes: LessonSpec = {
  id: "bun-primes",
  title: "TypeScript で素数を数える",
  description: "TypeScript を bun で型チェックしてから動かし、素数を数える",
  env: "bun",
  files: ["primes.ts"],
  run: "bun --check primes.ts",
  summary: { label: "素数の数", pattern: /^primes: (\d+)$/mu },
  expect: { exitCode: 0, summary: "25" },
};
