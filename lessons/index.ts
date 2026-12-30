import type { LessonSpec } from "../src/core/lesson-spec.ts";
import { awkAccessLog } from "./awk-access-log/lesson.ts";
import { awkRainfall } from "./awk-rainfall/lesson.ts";
import { bunPrimes } from "./bun-primes/lesson.ts";
import { bunTypeError } from "./bun-type-error/lesson.ts";
import { denoDigest } from "./deno-digest/lesson.ts";
import { denoPermission } from "./deno-permission/lesson.ts";
import { dieHard } from "./diehard/lesson.ts";
import { goPrimes } from "./go-primes/lesson.ts";
import { goTypeError } from "./go-type-error/lesson.ts";
import { jqBasics } from "./jq-basics/lesson.ts";
import { luaCoroutine } from "./lua-coroutine/lesson.ts";
import { luaMemoize } from "./lua-memoize/lesson.ts";
import { perlScores } from "./perl-scores/lesson.ts";
import { perlTypo } from "./perl-typo/lesson.ts";
import { pythonOrders } from "./python-orders/lesson.ts";
import { pythonTypeError } from "./python-type-error/lesson.ts";
import { rubyInventory } from "./ruby-inventory/lesson.ts";
import { rubyPatternMatch } from "./ruby-pattern-match/lesson.ts";
import { shellQuote } from "./shell-quote/lesson.ts";
import { shellWords } from "./shell-words/lesson.ts";
import { sqliteSales } from "./sqlite-sales/lesson.ts";
import { sqliteTree } from "./sqlite-tree/lesson.ts";

/**
 * 例の登録
 *
 * 例は lessons/<id>/lesson.ts に宣言し、使うファイルを同じディレクトリに置いてここに加える
 * 画面は選んだ環境の例をここに並んだ順に出す。アプリのコードは変えない
 */
export const lessons: readonly LessonSpec[] = [
  shellWords,
  shellQuote,
  pythonOrders,
  pythonTypeError,
  bunPrimes,
  bunTypeError,
  perlScores,
  perlTypo,
  jqBasics,
  dieHard,
  awkAccessLog,
  awkRainfall,
  luaMemoize,
  luaCoroutine,
  rubyInventory,
  rubyPatternMatch,
  sqliteSales,
  sqliteTree,
  goPrimes,
  goTypeError,
  denoDigest,
  denoPermission,
];
