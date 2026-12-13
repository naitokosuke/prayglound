import type { LessonSpec } from "../src/core/lesson-spec.ts";
import { dieHard } from "./diehard/lesson.ts";
import { jqBasics } from "./jq-basics/lesson.ts";

/**
 * 例の登録
 *
 * 例は lessons/<id>/lesson.ts に宣言し、使うファイルを同じディレクトリに置いてここに加える
 * 画面は選んだ環境の例をここに並んだ順に出す。アプリのコードは変えない
 */
export const lessons: readonly LessonSpec[] = [dieHard, jqBasics];
