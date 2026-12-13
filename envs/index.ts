import type { EnvSpec } from "../src/core/env-spec.ts";
import { jq } from "./jq/env.ts";
import { tlaTlc } from "./tla-tlc/env.ts";

/**
 * 環境の登録
 *
 * 画面の選択肢、fetch-assets、smoke はここに並んだものだけを使う。並べた順に画面に出る
 * 道具を足すときは envs/<id>/env.ts を書いてここに加える。アプリのコードは変えない
 */
export const envs: readonly EnvSpec[] = [tlaTlc, jq];
