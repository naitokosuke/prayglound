import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const denoDigest: LessonSpec = {
  id: "deno-digest",
  title: "Deno で SHA-256 を計算する",
  description: "Web 標準の crypto.subtle と top-level await を、TypeScript のまま動かす",
  env: "deno",
  files: ["digest.ts"],
  run: "deno run digest.ts",
  summary: { label: "ハッシュの先頭", pattern: /^sha256: ([0-9a-f]{8})/mu },
  expect: { exitCode: 0, summary: "61d7e61e" },
};
