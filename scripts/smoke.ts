// ブラウザと同じ runtime を Node の unkernel で動かし、環境の組み立てから TLC の検査までを確かめる
// 先に pnpm fetch-assets を実行しておく。Node 24.20 以上: pnpm smoke
// SMOKE_BASE_URL に配信先 (例: https://prayglound.example.workers.dev) を渡すと、
// イメージと環境のファイルをそこから取る。配信の確認に使う
import { readFile } from "node:fs/promises";
import { fetchDistro } from "unkernel/node";
import { sh, writeTextFile } from "../src/core/environment.ts";
import { installScript } from "../src/core/env-spec.ts";
import { bootUnkernel } from "../src/runtime/unkernel.ts";
import { tlaTlc } from "../envs/tla-tlc/env.ts";

const mirror = new URL("../public/mirror/", import.meta.url);
const lesson = new URL("../lessons/diehard/", import.meta.url);
const seconds = (t0: number): string => ((performance.now() - t0) / 1000).toFixed(2);

const base = process.env["SMOKE_BASE_URL"];
const remote = base === undefined || base === "" ? undefined : new URL("/", base);

let t0 = performance.now();
const { env } = await bootUnkernel({
  distro:
    remote === undefined
      ? await fetchDistro("debian")
      : new URL("distros/debian.erofs", remote).href,
  assetSource: async (hash) =>
    remote === undefined
      ? new Response(await readFile(new URL(hash, mirror)))
      : fetch(new URL(`mirror/${hash}`, remote)),
});
console.log(`起動: ${seconds(t0)} 秒`);

t0 = performance.now();
const proc = await env.spawnPipes(["/bin/sh", "-c", installScript(tlaTlc)]);
const decoder = new TextDecoder();
proc.onStdout((bytes) => {
  process.stdout.write(decoder.decode(bytes));
});
proc.onStderr((bytes) => {
  process.stderr.write(decoder.decode(bytes));
});
await proc.closeStdin();
const installed = await proc.ended;
console.log(`環境の組み立て: ${seconds(t0)} 秒 (終了コード ${installed})`);
if (installed !== 0) {
  process.exit(1);
}

await Promise.all(
  ["DieHard.tla", "DieHard.cfg"].map(async (name) => {
    await writeTextFile(
      env,
      `/home/user/lessons/diehard/${name}`,
      await readFile(new URL(name, lesson), "utf8"),
    );
  }),
);
t0 = performance.now();
const result = await sh(env, `cd ~/lessons/diehard && ${tlaTlc.smoke}`);
const states = /(\d+) distinct states found/u.exec(result.stdout)?.[1];
console.log(`TLC: ${seconds(t0)} 秒、状態数 ${states ?? "不明"}、終了コード ${result.exitCode}`);
await env.dispose();
process.exit(result.exitCode === 0 && states === "16" ? 0 : 1);
