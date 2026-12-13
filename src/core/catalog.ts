/**
 * 環境と例の一覧
 *
 * envs/index.ts と lessons/index.ts が登録したものを、アプリとスクリプトが同じ形で受け取る
 * 道具を足すときは宣言と登録だけを足し、ここもアプリも変えない
 */
import { type EnvSpec, validateEnvSpec } from "./env-spec.ts";
import { type LessonSpec, validateLessonSpec } from "./lesson-spec.ts";

export interface Catalog {
  readonly envs: readonly EnvSpec[];
  readonly lessons: readonly LessonSpec[];
}

/** 環境の id から宣言を引く */
export const findEnv = (catalog: Catalog, id: string): EnvSpec | undefined =>
  catalog.envs.find((env) => env.id === id);

/** その環境で動く例 */
export const lessonsFor = (catalog: Catalog, envId: string): readonly LessonSpec[] =>
  catalog.lessons.filter((lesson) => lesson.env === envId);

const duplicates = (ids: readonly string[]): string[] =>
  ids.filter((id, index) => ids.indexOf(id) !== index);

/** 一覧の全体を確かめる。宣言それぞれの形、id の重なり、例が知らない環境を指していないか */
export const validateCatalog = (catalog: Catalog): string[] => {
  const errors: string[] = [];
  for (const env of catalog.envs) {
    errors.push(...validateEnvSpec(env).map((error) => `環境 ${env.id}: ${error}`));
  }
  for (const lesson of catalog.lessons) {
    errors.push(...validateLessonSpec(lesson).map((error) => `例 ${lesson.id}: ${error}`));
    if (findEnv(catalog, lesson.env) === undefined) {
      errors.push(`例 ${lesson.id}: 環境 "${lesson.env}" が登録されていない`);
    }
  }
  for (const id of duplicates(catalog.envs.map((env) => env.id))) {
    errors.push(`環境の id "${id}" が重なっている`);
  }
  for (const id of duplicates(catalog.lessons.map((lesson) => lesson.id))) {
    errors.push(`例の id "${id}" が重なっている`);
  }
  return errors;
};
