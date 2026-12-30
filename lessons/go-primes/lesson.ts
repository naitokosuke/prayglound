import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const goPrimes: LessonSpec = {
  id: "go-primes",
  title: "Go の goroutine で素数を数える",
  description: "範囲を 4 つの goroutine に分け、チャネルで結果を集める",
  env: "go",
  files: ["primes.go"],
  run: "go run primes.go",
  summary: { label: "素数の個数", pattern: /^primes: (\d+)$/mu },
  expect: { exitCode: 0, summary: "1229" },
};
