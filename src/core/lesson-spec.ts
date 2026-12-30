/**
 * 例 (教材) の宣言
 *
 * どの環境で、どのファイルを置き、何を実行し、結果をどう読むかをデータで書く
 * アプリはこの宣言だけを見て動かすので、道具や言語の名前はここに出てこない
 */
/** 出力から拾う要約。画面の計測表と smoke の突き合わせに使う */
export interface LessonSummary {
  /** 画面に出す名前 (例: 状態数) */
  readonly label: string;
  /** 出力に当てる正規表現。最初の括弧の中身を要約にする */
  readonly pattern: RegExp;
  /** どちらの出力に当てるか。省略すると stdout。エラーを数える例は stderr にする */
  readonly stream?: "stdout" | "stderr";
}

/** 実行の結果。要約と期待の突き合わせに使う */
export interface LessonOutput {
  readonly exitCode: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** 期待する結果。smoke と CI が突き合わせる */
export interface LessonExpect {
  /** 省略すると 0 */
  readonly exitCode?: number;
  /** summary が拾う値 */
  readonly summary?: string;
  /**
   * 言語サーバがファイルに出す診断のコード (例: TypeScript の型エラー 2322)。コードのない診断は出どころ (source)
   * 言語サーバのある環境で smoke が突き合わせる。省略すると診断が 1 つもないことを期待する
   */
  readonly diagnostics?: readonly string[];
  /**
   * 最初の診断の位置で hover が出るか。省略すると出ることを期待する
   * hover を出せない言語サーバの例だけ false にし、わけを環境の宣言に書く
   */
  readonly hover?: boolean;
}

export interface LessonSpec {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  /** 使う環境の id (EnvSpec.id) */
  readonly env: string;
  /** lessons/<id>/ にあるファイル。ゲストの ~/lessons/<id>/ に同じ名前で置く */
  readonly files: readonly string[];
  /** ~/lessons/<id>/ で実行するシェルの一文 */
  readonly run: string;
  readonly summary?: LessonSummary;
  readonly expect?: LessonExpect;
}

/** ゲストの中で例を置く場所 */
export const LESSONS_DIR = "/home/user/lessons";

export const lessonDir = (lesson: LessonSpec): string => `${LESSONS_DIR}/${lesson.id}`;

/** 例のディレクトリで run を実行するシェルの一文 */
export const lessonScript = (lesson: LessonSpec): string =>
  `cd ${lessonDir(lesson)} && ${lesson.run}`;

/** 出力から要約を拾う。宣言がなければ undefined、拾えなければ空文字 */
export const summarize = (
  lesson: LessonSpec,
  output: Pick<LessonOutput, "stdout" | "stderr">,
): string | undefined => {
  if (lesson.summary === undefined) {
    return undefined;
  }
  return lesson.summary.pattern.exec(output[lesson.summary.stream ?? "stdout"])?.[1] ?? "";
};

/** 結果が期待と合うかを確かめる。合わないところをまとめて返す */
export const checkExpect = (lesson: LessonSpec, result: LessonOutput): string[] => {
  const errors: string[] = [];
  const exitCode = lesson.expect?.exitCode ?? 0;
  if (result.exitCode !== exitCode) {
    errors.push(`終了コードが ${String(result.exitCode)} (期待は ${String(exitCode)})`);
  }
  const expected = lesson.expect?.summary;
  if (expected !== undefined) {
    const actual = summarize(lesson, result);
    if (actual !== expected) {
      errors.push(`${lesson.summary?.label ?? "要約"}が "${actual ?? ""}" (期待は "${expected}")`);
    }
  }
  return errors;
};

const ID = /^[a-z0-9][a-z0-9-]*$/u;
const FILE = /^[A-Za-z0-9._-]+$/u;

/** 宣言の形を確かめる。間違いはまとめて返す */
export const validateLessonSpec = (lesson: LessonSpec): string[] => {
  const errors: string[] = [];
  if (!ID.test(lesson.id)) {
    errors.push(`id "${lesson.id}" は英小文字、数字、ハイフンにする`);
  }
  const names = new Set<string>();
  for (const name of lesson.files) {
    if (!FILE.test(name) || name === "." || name === "..") {
      errors.push(`${name}: ファイル名に使えない文字がある`);
    }
    if (names.has(name)) {
      errors.push(`${name}: ファイル名が重なっている`);
    }
    names.add(name);
  }
  if (lesson.run.trim() === "") {
    errors.push("run が空");
  }
  if (lesson.expect?.summary !== undefined && lesson.summary === undefined) {
    errors.push("expect.summary を使うには summary が要る");
  }
  return errors;
};
