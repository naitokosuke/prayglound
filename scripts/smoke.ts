// ブラウザと同じ runtime を Node の unkernel で動かし、環境の組み立てから TLC の検査までを確かめる
// 先に vp run fetch-assets を実行しておく。vp run smoke で動かす
// SMOKE_BASE_URL に配信先 (例: https://prayglound.example.workers.dev) を渡すと、
// イメージと環境のファイルをそこから取る。配信の確認に使う
// 配信先を Cloudflare Access で守っているときは、CF_ACCESS_CLIENT_ID と CF_ACCESS_CLIENT_SECRET に
// service token を渡す。手元の中継 (scripts/access-proxy.ts) が付けて取りにいく
import { readFile } from "node:fs/promises";
import { fetchDistro } from "unkernel/node";
import { sh, writeTextFile } from "../src/core/environment.ts";
import { installScript } from "../src/core/env-spec.ts";
import { bootUnkernel } from "../src/runtime/unkernel.ts";
import { tlaTlc } from "../envs/tla-tlc/env.ts";
import { serviceTokenFromEnv, startAccessProxy } from "./access-proxy.ts";

const mirror = new URL("../public/mirror/", import.meta.url);
const lesson = new URL("../lessons/diehard/", import.meta.url);
const seconds = (t0: number): string => ((performance.now() - t0) / 1000).toFixed(2);

const base = process.env["SMOKE_BASE_URL"];
const target = base === undefined || base === "" ? undefined : new URL("/", base);
const token = serviceTokenFromEnv(process.env);
const proxy =
  target === undefined || token === undefined ? undefined : await startAccessProxy(target, token);
const remote = proxy?.url ?? target;

// Access のサインインへ回されたら、unkernel の分かりにくい失敗の前にここで止める
if (remote !== undefined) {
  const probe = await fetch(new URL("distros/debian.erofs", remote), {
    method: "HEAD",
    redirect: "manual",
  });
  if (probe.status !== 200) {
    const hint =
      token === undefined
        ? "Access で守っているなら CF_ACCESS_CLIENT_ID と CF_ACCESS_CLIENT_SECRET を渡す"
        : "service token が Access の Service Auth のポリシーに入っているか確かめる";
    console.error(`配信先が HTTP ${String(probe.status)} を返した。${hint}`);
    await proxy?.close();
    process.exit(1);
  }
}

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
await proxy?.close();
process.exit(result.exitCode === 0 && states === "16" ? 0 : 1);
