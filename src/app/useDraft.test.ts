import { expect, test, vi } from "vite-plus/test";
import { shallowRef } from "vue";
import type { LessonSpec } from "../core/lesson-spec.ts";
import { catalog } from "./catalog.ts";
import { useDraft } from "./useDraft.ts";

const first = catalog.lessons.at(0);
const second = catalog.lessons.at(1);

test("例を選ぶと元のファイルとコマンドを読み、書き換えると印が付く", async () => {
  if (first === undefined) {
    throw new Error("例がない");
  }
  const selected = shallowRef<LessonSpec | undefined>(first);
  const { draft, edit, setRun, reset } = useDraft(() => selected.value);
  await vi.waitFor(() => {
    expect(draft.value).toBeDefined();
  });
  expect(draft.value?.lessonId).toBe(first.id);
  expect(draft.value?.files.map((file) => file.name)).toEqual(first.files);
  expect(draft.value?.edited).toBe(false);

  const name = first.files.at(0) ?? "";
  edit(name, "changed");
  setRun("true");
  expect(draft.value?.files.find((file) => file.name === name)?.content).toBe("changed");
  expect(draft.value?.run).toBe("true");
  expect(draft.value?.edited).toBe(true);

  await reset();
  expect(draft.value?.run).toBe(first.run);
  expect(draft.value?.edited).toBe(false);
});

test("写しがまだ別の例のものなら、実行には元のファイルを使う", async () => {
  if (first === undefined || second === undefined) {
    throw new Error("例が 2 つない");
  }
  const { forRun } = useDraft(() => first);
  const other = await forRun(second);
  expect(other.lessonId).toBe(second.id);
  expect(other.edited).toBe(false);
});
