import type { Catalog } from "../core/catalog.ts";
import type { EnvBadge, EnvSpec } from "../core/env-spec.ts";
import type { LessonSpec } from "../core/lesson-spec.ts";
import { envs } from "../../envs/index.ts";
import { lessons } from "../../lessons/index.ts";

/** 登録された環境と例。画面はここから選ぶ */
export const catalog: Catalog = { envs, lessons };

// 例のファイルは選んだときに初めて読む。宣言 (lesson.ts) は含めない
const sources = new Map(
  Object.entries(
    import.meta.glob<string>(["../../lessons/*/*", "!../../lessons/*/lesson.ts"], {
      query: "?raw",
      import: "default",
    }),
  ),
);

/** 例のファイルの中身を読む (lessons/<id>/<name>) */
export const readLessonFile = (lesson: LessonSpec, name: string): Promise<string> => {
  const load = sources.get(`../../lessons/${lesson.id}/${name}`);
  return load === undefined
    ? Promise.reject(new Error(`lessons/${lesson.id}/${name} がありません`))
    : load();
};

const HUE_STEP = 47;

export const badgeOf = (spec: EnvSpec): EnvBadge =>
  spec.badge ?? {
    label: spec.id.slice(0, 2),
    hue: (spec.id.length * HUE_STEP) % 360,
  };
