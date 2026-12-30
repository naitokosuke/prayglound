import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const luaMemoize: LessonSpec = {
  id: "lua-memoize",
  title: "Lua のクロージャでメモ化する",
  description: "関数を包むクロージャに結果を覚えさせ、フィボナッチ数の呼び出しを減らす",
  env: "lua",
  files: ["memoize.lua"],
  run: "lua memoize.lua",
  summary: { label: "呼び出しの回数", pattern: /^calls: (\d+)$/mu },
  expect: { exitCode: 0, summary: "81" },
};
