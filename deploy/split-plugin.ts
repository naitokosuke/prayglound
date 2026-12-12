// クライアントのビルド結果のうち 25 MiB を超えるファイルを分割し、目録を書く
// 分割したファイルは deploy/worker.ts が元のパスで配る
import { createHash } from "node:crypto";
import { readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite-plus";
import {
  ASSET_LIMIT,
  MANIFEST_PATH,
  PART_SIZE,
  partCount,
  partName,
  type LargeFile,
  type Manifest,
} from "./large-files.ts";

const CONTENT_TYPES: Record<string, string> = {
  ".erofs": "application/octet-stream",
  ".whl": "application/zip",
};

const listFiles = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
};

const split = async (outDir: string, file: string): Promise<[string, LargeFile]> => {
  const bytes = await readFile(file);
  const urlPath = `/${path.relative(outDir, file).split(path.sep).join("/")}`;
  const count = partCount(bytes.length, PART_SIZE);
  const parts = Array.from({ length: count }, (_, index) => partName(urlPath, index));
  await Promise.all(
    parts.map((part, index) =>
      writeFile(
        path.join(outDir, part),
        bytes.subarray(index * PART_SIZE, (index + 1) * PART_SIZE),
      ),
    ),
  );
  await rm(file);
  return [
    urlPath,
    {
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      partSize: PART_SIZE,
      parts,
      contentType: CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
    },
  ];
};

export const splitLargeFiles = (): Plugin => ({
  name: "prayglound:split-large-files",
  apply: "build",
  applyToEnvironment: (environment) => environment.name === "client",
  async closeBundle() {
    const outDir = path.resolve(this.environment.config.root, this.environment.config.build.outDir);
    const files = await listFiles(outDir);
    const sizes = await Promise.all(files.map(async (file) => (await stat(file)).size));
    const large = files.filter((_, index) => (sizes[index] ?? 0) > ASSET_LIMIT);
    const manifest: Manifest = Object.fromEntries(
      await Promise.all(large.map((file) => split(outDir, file))),
    );
    await writeFile(path.join(outDir, MANIFEST_PATH), `${JSON.stringify(manifest, null, 2)}\n`);
    for (const [urlPath, entry] of Object.entries(manifest)) {
      this.environment.logger.info(
        `${urlPath} (${String(entry.size)} バイト) を ${String(entry.parts.length)} 個に分割した`,
      );
    }
  },
});
