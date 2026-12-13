// 開発用の配信ファイルを public/ に置く
// - public/distros/debian.erofs: unkernel の Debian イメージ (78 MB)
// - public/mirror/<sha256>: 登録された環境 (envs/index.ts) のファイル (CORS を許さない取得元のため)
// vp run fetch-assets で動かす
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { fetchDistro } from "unkernel/node";
import { envs } from "../envs/index.ts";
import type { EnvAsset } from "../src/core/env-spec.ts";

const root = new URL("../public/", import.meta.url);
await mkdir(new URL("distros/", root), { recursive: true });
await mkdir(new URL("mirror/", root), { recursive: true });

const distro = await fetchDistro("debian");
const distroOut = new URL("distros/debian.erofs", root);
await copyFile(distro, distroOut);
console.log(`distro: ${distro} -> public/distros/debian.erofs`);

const sha256 = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const exists = (url: URL): Promise<boolean> =>
  stat(url).then(
    () => true,
    () => false,
  );

const mirrorAsset = async (asset: EnvAsset): Promise<void> => {
  const out = new URL(`mirror/${asset.sha256}`, root);
  if ((await exists(out)) && sha256(await readFile(out)) === asset.sha256) {
    console.log(`mirror: ${asset.name} はある`);
    return;
  }
  const response = await fetch(asset.url);
  if (!response.ok) {
    throw new Error(`${asset.url}: ${String(response.status)}`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (sha256(bytes) !== asset.sha256) {
    throw new Error(`${asset.name}: sha256 が一致しない`);
  }
  await writeFile(out, bytes);
  console.log(`mirror: ${asset.name} (${String(bytes.length)} bytes)`);
};

await Promise.all(envs.flatMap((env) => env.assets).map((asset) => mirrorAsset(asset)));
