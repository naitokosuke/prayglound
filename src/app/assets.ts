import { findAsset } from "../core/env-spec.ts";
import { envs } from "../../envs/tla-tlc/env.ts";

/**
 * ゲストが求めたファイルをブラウザで取る
 *
 * 配信元の /mirror/<sha256> を先に見て、なければ宣言の url を取りにいく (CORS を許す取得元だけ通る)
 * 中身の検証はゲストの sha256sum が行う
 */
export const browserAssetSource = async (sha256: string): Promise<Response> => {
  const mirrored = await fetch(`${import.meta.env.BASE_URL}mirror/${sha256}`);
  if (mirrored.ok) {
    return mirrored;
  }
  const asset = findAsset(envs, sha256);
  if (asset === undefined) {
    return new Response("unknown asset\n", { status: 404 });
  }
  return fetch(asset.url);
};
