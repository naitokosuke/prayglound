import { describe, expect, test } from "vite-plus/test";
import { CHUNK_LIMIT, oversizedChunks } from "./chunk-budget.ts";

const exempt = [{ module: /\/unkernel\/dist\/_chunks\/core\.mjs$/u, reason: "1 つのモジュール" }];
const core = "/repo/node_modules/unkernel/dist/_chunks/core.mjs";

describe("oversizedChunks", () => {
  test("上限以下のチャンクは返さない", () => {
    const chunks = [{ fileName: "a.js", bytes: CHUNK_LIMIT, moduleIds: ["/src/a.ts"] }];
    expect(oversizedChunks(chunks, exempt)).toEqual([]);
  });

  test("上限を超えたチャンクを返す", () => {
    const big = { fileName: "a.js", bytes: CHUNK_LIMIT + 1, moduleIds: ["/src/a.ts"] };
    expect(oversizedChunks([big], exempt)).toEqual([big]);
  });

  test("外す対象のモジュールだけのチャンクは返さない", () => {
    const chunks = [{ fileName: "core.js", bytes: 610_000, moduleIds: [core] }];
    expect(oversizedChunks(chunks, exempt)).toEqual([]);
  });

  test("外す対象に別のモジュールが混ざったら返す", () => {
    const mixed = { fileName: "core.js", bytes: 610_000, moduleIds: [core, "/src/a.ts"] };
    expect(oversizedChunks([mixed], exempt)).toEqual([mixed]);
  });
});
