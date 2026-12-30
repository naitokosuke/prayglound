import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const luaCoroutine: LessonSpec = {
  id: "lua-coroutine",
  title: "Lua のコルーチンで素数を作る",
  description: "終わりのない素数の列をコルーチンで書き、要る分だけ取り出す",
  env: "lua",
  files: ["primes.lua"],
  run: "lua primes.lua",
  summary: { label: "素数の和", pattern: /^sum: (\d+)$/mu },
  expect: { exitCode: 0, summary: "129" },
};
