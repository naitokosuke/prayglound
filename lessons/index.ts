import type { LessonSpec } from "../src/core/lesson-spec.ts";
import { bunPrimes } from "./bun-primes/lesson.ts";
import { bunTypeError } from "./bun-type-error/lesson.ts";
import { dieHard } from "./diehard/lesson.ts";
import { jqBasics } from "./jq-basics/lesson.ts";
import { perlScores } from "./perl-scores/lesson.ts";
import { perlTypo } from "./perl-typo/lesson.ts";
import { pythonOrders } from "./python-orders/lesson.ts";
import { pythonTypeError } from "./python-type-error/lesson.ts";
import { shellQuote } from "./shell-quote/lesson.ts";
import { shellWords } from "./shell-words/lesson.ts";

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
];
