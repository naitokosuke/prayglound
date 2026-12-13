import { expect, test } from "vite-plus/test";
import { type EnvSpec, findAsset, installScript, validateEnvSpec } from "./env-spec.ts";

const spec: EnvSpec = {
  id: "demo",
  title: "demo",
  assets: [{ name: "a.jar", url: "https://example.org/a.jar", sha256: "a".repeat(64) }],
  setup: ['cp "$ASSETS/a.jar" .'],
  ready: "test -f a.jar",
};

test("正しい宣言には間違いがない", () => {
  expect(validateEnvSpec(spec)).toEqual([]);
});

test("ハッシュと url の間違いを見つける", () => {
  const bad: EnvSpec = { ...spec, assets: [{ name: "a b", url: "http://x", sha256: "zz" }] };
  expect(validateEnvSpec(bad)).toHaveLength(3);
});

test("組み立て済みなら setup の前に抜ける", () => {
  const script = installScript(spec);
  expect(script.indexOf("組み立て済み")).toBeLessThan(script.indexOf('cp "$ASSETS/a.jar"'));
  expect(script).toContain(`http://assets.prayglound.internal/${"a".repeat(64)}`);
});

test("sha256 でファイルを引ける", () => {
  expect(findAsset([spec], "a".repeat(64))?.name).toBe("a.jar");
  expect(findAsset([spec], "b".repeat(64))).toBeUndefined();
});

test("Linux に最初からある道具だけの環境は setup が要らない", () => {
  const builtIn: EnvSpec = { id: "sh", title: "sh", assets: [], setup: [], ready: "command -v sh" };
  expect(validateEnvSpec(builtIn)).toEqual([]);
  expect(validateEnvSpec({ ...spec, setup: [] })).toEqual(["assets を使う setup が空"]);
  expect(validateEnvSpec({ ...builtIn, ready: " " })).toEqual(["ready が空"]);
});
