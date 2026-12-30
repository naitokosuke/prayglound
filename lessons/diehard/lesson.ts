import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const dieHard: LessonSpec = {
  id: "diehard",
  title: "DieHard を TLC で検査",
  description: "映画 Die Hard 3 の水差しの問題を TLC で全探索する",
  env: "tla-tlc",
  files: ["DieHard.tla", "DieHard.cfg"],
  run: "tlc -workers 1 DieHard",
  summary: { label: "状態数", pattern: /(\d+) distinct states found/u },
  expect: { exitCode: 0, summary: "16" },
};
