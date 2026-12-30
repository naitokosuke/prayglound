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
  /** 元のファイルを読み直すたびに増える。エディタはこれが変わったときだけ中身を入れ替える */
  readonly revision: number;
}

export const loadDraft = async (lesson: LessonSpec, revision: number): Promise<Draft> => ({
  lessonId: lesson.id,
  files: await Promise.all(
    lesson.files.map(async (name) => ({ name, content: await readLessonFile(lesson, name) })),
  ),
  run: lesson.run,
  edited: false,
  revision,
});

interface Shared {
  readonly files: Readonly<Record<string, string>>;
  readonly run: string;
}

const withShared = (draft: Draft, shared: Shared, revision: number): Draft => ({
  ...draft,
  files: draft.files.map((file) => ({
    name: file.name,
    content: shared.files[file.name] ?? file.content,
  })),
  run: shared.run,
  edited: true,
  revision,
});

/** 選んだ例の写し。例を選ぶと元のファイルを読み、画面での書き換えを持つ */
export const useDraft = (lesson: () => LessonSpec | undefined) => {
  const draft = shallowRef<Draft>();
  let revision = 0;
  const reset = async (): Promise<void> => {
    const current = lesson();
    revision += 1;
    const next = current === undefined ? undefined : await loadDraft(current, revision);
    // 読んでいるあいだに別の例を選んだら捨てる
    if (lesson() === current) {
      draft.value = next;
    }
  };
  const loaded = reset();
  watch(lesson, () => void reset());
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
  const restore = (shared: Shared): void => {
    if (draft.value !== undefined) {
      revision += 1;
      draft.value = withShared(draft.value, shared, revision);
    }
  };
  /** 実行に使う写し。まだ読めていなければ元のファイルを読む */
  const forRun = (current: LessonSpec): Promise<Draft> =>
    draft.value?.lessonId === current.id ? Promise.resolve(draft.value) : loadDraft(current, 0);
  return { draft, loaded, edit, setRun, reset, restore, forRun };
};
