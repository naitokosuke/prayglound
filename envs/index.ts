import type { EnvSpec } from "../src/core/env-spec.ts";
import { awk } from "./awk/env.ts";
import { bunEnv } from "./bun/env.ts";
import { deno } from "./deno/env.ts";
import { go } from "./go/env.ts";
import { jq } from "./jq/env.ts";
import { lua } from "./lua/env.ts";
import { perl } from "./perl/env.ts";
import { python } from "./python/env.ts";
import { ruby } from "./ruby/env.ts";
import { shell } from "./shell/env.ts";
import { sqlite } from "./sqlite/env.ts";
import { tlaTlc } from "./tla-tlc/env.ts";

/**
 * 環境の登録
 *
 * 画面の選択肢、fetch-assets、smoke はここに並んだものだけを使う。並べた順に画面に出て、最初のものが既定になる
 * 既定はシェルにする。取得するのはエディタの言語サーバ (Bun、bash-language-server、ShellCheck) だけ
 * 道具を足すときは envs/<id>/env.ts を書いてここに加える。アプリのコードは変えない
 */
export const envs: readonly EnvSpec[] = [
  shell,
  python,
  bunEnv,
  perl,
  jq,
  tlaTlc,
  awk,
  lua,
  ruby,
  sqlite,
  go,
  deno,
];
