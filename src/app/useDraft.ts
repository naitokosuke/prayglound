import { shallowRef, watch } from "vue";
import type { LessonSpec } from "../core/lesson-spec.ts";
import { readLessonFile } from "./catalog.ts";

export interface LessonFile {
  readonly name: string;
  readonly content: string;
}

/** 画面で書き換えられる例の写し。ファイルの中身と実行するコマンドを持つ */
export interface Draft {
  readonly lessonId: string;
  readonly files: readonly LessonFile[];
  readonly run: string;
  /** 書き換えたら true。宣言の期待とは突き合わせない */
  readonly edited: boolean;
}

const loadDraft = async (lesson: LessonSpec): Promise<Draft> => ({
  lessonId: lesson.id,
  files: await Promise.all(
    lesson.files.map(async (name) => ({ name, content: await readLessonFile(lesson, name) })),
  ),
  run: lesson.run,
  edited: false,
});

/** 選んだ例の写し。例を選ぶと元のファイルを読み、画面での書き換えを持つ */
export const useDraft = (lesson: () => LessonSpec | undefined) => {
  const draft = shallowRef<Draft>();
  const reset = async (): Promise<void> => {
    const current = lesson();
    const next = current === undefined ? undefined : await loadDraft(current);
    // 読んでいるあいだに別の例を選んだら捨てる
    if (lesson() === current) {
      draft.value = next;
    }
  };
  watch(lesson, () => void reset(), { immediate: true });
  const change = (patch: Partial<Pick<Draft, "files" | "run">>): void => {
    if (draft.value !== undefined) {
      draft.value = { ...draft.value, ...patch, edited: true };
    }
  };
  const edit = (name: string, content: string): void => {
    const files = draft.value?.files;
    if (files !== undefined) {
      change({ files: files.map((file) => (file.name === name ? { name, content } : file)) });
    }
  };
  const setRun = (run: string): void => {
    change({ run });
  };
  /** 実行に使う写し。まだ読めていなければ元のファイルを読む */
  const forRun = (current: LessonSpec): Promise<Draft> =>
    draft.value?.lessonId === current.id ? Promise.resolve(draft.value) : loadDraft(current);
  return { draft, edit, setRun, reset, forRun };
};
