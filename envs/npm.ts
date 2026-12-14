import type { EnvAsset } from "../src/core/env-spec.ts";

/**
 * npm のパッケージを環境のファイルとして宣言する
 *
 * registry.npmjs.org は CORS を許すのでブラウザが直接取れる
 * sha256 と size は tarball を取り、registry の integrity (sha512) と照らしてから計った値を書く
 */

/** [パッケージ名, バージョン, sha256, size] */
export type NpmPackage = readonly [name: string, version: string, sha256: string, size: number];

/** registry の tarball。名前はスコープも含めて重ならないようにする (@types/bun は types-bun-1.4.5.tgz) */
export const npmAsset = ([name, version, sha256, size]: NpmPackage): EnvAsset => ({
  name: `${name.replace(/^@/u, "").replace("/", "-")}-${version}.tgz`,
  url: `https://registry.npmjs.org/${name}/-/${name.split("/").at(-1) ?? name}-${version}.tgz`,
  sha256,
  size,
});

/**
 * パッケージを $PREFIX/node_modules に平らに置く setup の行
 *
 * 並びは npm install が作る node_modules と同じにする (入れ子のないもの)
 */
export const unpackNpm = (packages: readonly NpmPackage[]): string[] =>
  packages.map((pkg) => {
    const [name] = pkg;
    return `mkdir -p node_modules/${name} && tar -xzf "$ASSETS/${npmAsset(pkg).name}" --strip-components=1 -C node_modules/${name}`;
  });
