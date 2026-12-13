import type { EnvAsset } from "../src/core/env-spec.ts";

/**
 * conda-forge のパッケージを環境のファイルとして宣言する
 *
 * conda-forge は aarch64 の Linux 向けに多くの言語の処理系を配っていて、CORS を許すのでブラウザが直接取れる
 * sha256 と size は conda-forge の repodata.json の値を書く
 */
export const condaForge = (
  subdir: "linux-aarch64" | "noarch",
  file: string,
  sha256: string,
  size: number,
): EnvAsset => ({
  name: file,
  url: `https://conda.anaconda.org/conda-forge/${subdir}/${file}`,
  sha256,
  size,
});

/**
 * .conda を $PREFIX に展開する setup の行
 *
 * .conda は zip で、中の pkg-*.tar.zst が中身。Debian の unzip と zstd で開ける
 */
export const unpackConda = (assets: readonly EnvAsset[]): string[] =>
  assets.map((asset) => `unzip -p "$ASSETS/${asset.name}" 'pkg-*.tar.zst' | zstd -dcq | tar -x`);
