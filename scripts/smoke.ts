// ブラウザと同じ runtime を Node の unkernel で動かし、登録された環境を組み立てて、例を期待と突き合わせる
// 先に vp run fetch-assets を実行しておく。vp run smoke で動かす
// 引数に環境か例の id を渡すと、それだけを確かめる (例: node scripts/smoke.ts jq-basics)
// SMOKE_BASE_URL に配信先 (例: https://prayglound.example.workers.dev) を渡すと、
// イメージと環境のファイルをそこから取る。配信の確認に使う
// 配信先を Cloudflare Access で守っているときは、CF_ACCESS_CLIENT_ID と CF_ACCESS_CLIENT_SECRET に
// service token を渡す。手元の中継 (scripts/access-proxy.ts) が付けて取りにいく
import { readFile } from "node:fs/promises";
import { fetchDistro } from "unkernel/node";
import { type Catalog, lessonsFor, validateCatalog } from "../src/core/catalog.ts";
import { type Environment, sh, writeTextFile } from "../src/core/environment.ts";
import { type EnvSpec, installScript } from "../src/core/env-spec.ts";
import {
  checkExpect,
  type LessonSpec,
  lessonDir,
  lessonScript,
  summarize,
} from "../src/core/lesson-spec.ts";
import { bootUnkernel } from "../src/runtime/unkernel.ts";
import { envs } from "../envs/index.ts";
import { lessons } from "../lessons/index.ts";
import { serviceTokenFromEnv, startAccessProxy } from "./access-proxy.ts";

const mirror = new URL("../public/mirror/", import.meta.url);
const lessonsRoot = new URL("../lessons/", import.meta.url);
const seconds = (t0: number): string => ((performance.now() - t0) / 1000).toFixed(2);

const catalog: Catalog = { envs, lessons };
const invalid = validateCatalog(catalog);
if (invalid.length > 0) {
  console.error(invalid.join("\n"));
  process.exit(1);
}

// 引数で絞る。環境の id ならその環境の例をすべて、例の id ならその例と環境だけ
const only = new Set(process.argv.slice(2));
const pickedLessons = lessons.filter(
  (lesson) => only.size === 0 || only.has(lesson.id) || only.has(lesson.env),
);
const pickedEnvs = envs.filter(
  (env) =>
    only.size === 0 || only.has(env.id) || pickedLessons.some((lesson) => lesson.env === env.id),
);
if (pickedEnvs.length === 0) {
  console.error(`知らない id: ${[...only].join(", ")}`);
  process.exit(1);
}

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

const decoder = new TextDecoder();
const install = async (guest: Environment, spec: EnvSpec): Promise<boolean> => {
  t0 = performance.now();
  const proc = await guest.spawnPipes(["/bin/sh", "-c", installScript(spec)]);
  proc.onStdout((bytes) => {
    process.stdout.write(decoder.decode(bytes));
  });
  proc.onStderr((bytes) => {
    process.stderr.write(decoder.decode(bytes));
  });
  await proc.closeStdin();
  const code = await proc.ended;
  console.log(`${spec.title} の組み立て: ${seconds(t0)} 秒 (終了コード ${String(code)})`);
  return code === 0;
};

const run = async (guest: Environment, lesson: LessonSpec): Promise<string[]> => {
  await Promise.all(
    lesson.files.map(async (name) => {
      const text = await readFile(new URL(`${lesson.id}/${name}`, lessonsRoot), "utf8");
      await writeTextFile(guest, `${lessonDir(lesson)}/${name}`, text);
    }),
  );
  t0 = performance.now();
  const result = await sh(guest, lessonScript(lesson));
  const summary = summarize(lesson, result.stdout);
  const errors = checkExpect(lesson, result);
  const detail = summary === undefined ? "" : `、${lesson.summary?.label ?? "要約"} ${summary}`;
  console.log(`${lesson.title}: ${seconds(t0)} 秒${detail}、終了コード ${String(result.exitCode)}`);
  if (errors.length > 0) {
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
  }
  return errors.map((error) => `${lesson.id}: ${error}`);
};

const failures: string[] = [];
for (const spec of pickedEnvs) {
  // 組み立ては順に行う (ゲストは 1 CPU で、出力も混ざらない)
  // oxlint-disable-next-line no-await-in-loop
  if (!(await install(env, spec))) {
    failures.push(`${spec.id}: 組み立てに失敗`);
    continue;
  }
  for (const lesson of lessonsFor(catalog, spec.id).filter((l) => pickedLessons.includes(l))) {
    // oxlint-disable-next-line no-await-in-loop
    failures.push(...(await run(env, lesson)));
  }
}
await env.dispose();
await proxy?.close();

if (failures.length > 0) {
  console.error(`\n期待と違う:\n${failures.join("\n")}`);
  process.exit(1);
}
console.log(
  `\n${String(pickedEnvs.length)} 個の環境と ${String(pickedLessons.length)} 個の例を確かめた`,
);
process.exit(0);
