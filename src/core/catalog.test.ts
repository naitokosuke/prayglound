import { expect, test } from "vite-plus/test";
import { type Catalog, findEnv, lessonsFor, validateCatalog } from "./catalog.ts";
import type { EnvSpec } from "./env-spec.ts";
import type { LessonSpec } from "./lesson-spec.ts";

const tool: EnvSpec = {
  id: "tool",
  title: "tool",
  assets: [],
  setup: ["true"],
  ready: "true",
};
const lesson: LessonSpec = { id: "first", title: "first", env: "tool", files: [], run: "tool" };
const catalog: Catalog = { envs: [tool], lessons: [lesson] };

test("正しい一覧には間違いがない", () => {
  expect(validateCatalog(catalog)).toEqual([]);
});

test("環境ごとに例を引ける", () => {
  expect(findEnv(catalog, "tool")).toBe(tool);
  expect(lessonsFor(catalog, "tool")).toEqual([lesson]);
  expect(lessonsFor(catalog, "other")).toEqual([]);
});

test("id の重なりと、登録されていない環境を見つける", () => {
  const bad: Catalog = {
    envs: [tool, tool],
    lessons: [lesson, lesson, { ...lesson, id: "orphan", env: "missing" }],
  };
  expect(validateCatalog(bad)).toEqual([
    '例 orphan: 環境 "missing" が登録されていない',
    '環境の id "tool" が重なっている',
    '例の id "first" が重なっている',
  ]);
});

test("宣言それぞれの間違いも集める", () => {
  const bad: Catalog = { envs: [{ ...tool, setup: [] }], lessons: [] };
  expect(validateCatalog(bad)).toEqual(["環境 tool: setup が空"]);
});
