import { expect, test } from "vite-plus/test";
import { validateCatalog } from "../core/catalog.ts";
import { catalog, readLessonFile } from "./catalog.ts";

test("登録された環境と例に間違いがない", () => {
  expect(validateCatalog(catalog)).toEqual([]);
});

test("例が使うファイルはすべて lessons/<id>/ にある", async () => {
  const files = catalog.lessons.flatMap((lesson) =>
    lesson.files.map(async (name) => ({ name, text: await readLessonFile(lesson, name) })),
  );
  for (const { name, text } of await Promise.all(files)) {
    expect(text, name).not.toBe("");
  }
});
