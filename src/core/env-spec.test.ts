import { expect, test } from "vite-plus/test";
import {
  type EnvSpec,
  findAsset,
  installScript,
  languageIdOf,
  languageServerScript,
  validateEnvSpec,
} from "./env-spec.ts";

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

test("ビルドを確かめたあと、取得したファイルを消してディスクを空ける", () => {
  const script = installScript(spec);
  expect(script.indexOf("( test -f a.jar )")).toBeLessThan(
    script.indexOf(`rm -f "$ASSETS"/'a.jar'`),
  );
  expect(script).toContain(`rm -f "$ASSETS"/'a.jar'`);
});

test("印の文字数と色相の間違いを見つける", () => {
  expect(validateEnvSpec({ ...spec, badge: { label: "Py", hue: 235 } })).toEqual([]);
  expect(validateEnvSpec({ ...spec, badge: { label: "Python", hue: 360 } })).toHaveLength(2);
});

test("ビルド済みなら setup の前に抜ける", () => {
  const script = installScript(spec);
  expect(script.indexOf("ビルド済み")).toBeLessThan(script.indexOf('cp "$ASSETS/a.jar"'));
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

test("言語サーバは拡張子から languageId を引き、例のディレクトリで起動する", () => {
  const server = { command: 'exec "$PREFIX/bin/ls" --stdio', languages: { ".ts": "typescript" } };
  expect(validateEnvSpec({ ...spec, languageServer: server })).toEqual([]);
  expect(languageIdOf(server, "src/a.ts")).toBe("typescript");
  expect(languageIdOf(server, "a.py")).toBeUndefined();
  expect(languageIdOf(server, "Makefile")).toBeUndefined();
  const script = languageServerScript(spec, server, "/home/user/lessons/a b");
  expect(script).toContain(`export PREFIX="$HOME/.local/share/prayglound/envs/demo"`);
  expect(script).toContain("cd '/home/user/lessons/a b'");
  expect(script.endsWith(server.command)).toBe(true);
});

test("言語サーバの宣言の間違いを見つける", () => {
  const server = { command: " ", languages: { ts: "typescript" } };
  expect(validateEnvSpec({ ...spec, languageServer: server })).toEqual([
    "languageServer.command が空",
    'languageServer.languages: "ts" はドットから始まる拡張子にする',
  ]);
});
