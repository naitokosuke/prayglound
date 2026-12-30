import { computed, shallowRef, watch, watchEffect } from "vue";
import { findEnv, lessonsFor } from "../core/catalog.ts";
import type { LessonSpec } from "../core/lesson-spec.ts";
import { catalog } from "./catalog.ts";
import { decodeShare, encodeShare, formatRoute, type Route, type SharedDraft } from "./share.ts";
import type { Draft } from "./useDraft.ts";

/** 環境と例の選択。環境を替えると、その環境の最初の例を選び直す */
export const useSelection = (route: Route) => {
  const envId = shallowRef(findEnv(catalog, route.envId ?? "")?.id ?? catalog.envs.at(0)?.id ?? "");
  const lessons = computed(() => lessonsFor(catalog, envId.value));
  const known = (id: string | undefined): boolean =>
    lessons.value.some((candidate) => candidate.id === id);
  const lessonId = shallowRef(
    (known(route.lessonId) ? route.lessonId : lessons.value[0]?.id) ?? "",
  );
  watch(envId, () => {
    if (!known(lessonId.value)) {
      lessonId.value = lessons.value[0]?.id ?? "";
    }
  });
  watchEffect(() => {
    history.replaceState(null, "", formatRoute({ envId: envId.value, lessonId: lessonId.value }));
  });
  const lesson = (): LessonSpec | undefined =>
    lessons.value.find((candidate) => candidate.id === lessonId.value);
  const open = (target: LessonSpec): void => {
    envId.value = target.env;
    lessonId.value = target.id;
  };
  return { envs: catalog.envs, envId, lessons, lessonId, lesson, open };
};

export const restoreShared = async (
  route: Route,
  loaded: Promise<void>,
  restore: (shared: SharedDraft) => void,
): Promise<void> => {
  if (route.payload === undefined) {
    return;
  }
  const shared = await decodeShare(route.payload);
  await loaded;
  if (shared !== undefined) {
    restore(shared);
  }
};

export const shareUrl = async (
  selection: ReturnType<typeof useSelection>,
  draft: Draft | undefined,
): Promise<string> => {
  const payload =
    draft?.edited === true
      ? await encodeShare({
          files: Object.fromEntries(draft.files.map((file) => [file.name, file.content])),
          run: draft.run,
        })
      : undefined;
  const route = { envId: selection.envId.value, lessonId: selection.lessonId.value, payload };
  return new URL(formatRoute(route), location.href).href;
};
