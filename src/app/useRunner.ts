import { shallowRef } from "vue";
import { findEnv } from "../core/catalog.ts";
import type { Environment, PipeProcess } from "../core/environment.ts";
import type { LessonSpec } from "../core/lesson-spec.ts";
import { catalog } from "./catalog.ts";
import type { Recorder } from "./recorder.ts";
import { installEnv, runLesson } from "./steps.ts";
import type { Draft } from "./useDraft.ts";
import type { Linux } from "./useLinux.ts";

export type EnvState = "building" | "ready" | "failed";

/** 環境をビルドする。このページでビルドを確かめた環境は飛ばす */
export const useInstaller = (recorder: Recorder) => {
  const installed = new Set<string>();
  const states = shallowRef<ReadonlyMap<string, EnvState>>(new Map());
  const mark = (id: string, state: EnvState): void => {
    states.value = new Map(states.value).set(id, state);
  };
  const ensure = async (current: Environment, id: string): Promise<boolean> => {
    const spec = findEnv(catalog, id);
    if (spec === undefined) {
      recorder.appendBuild(`\n環境 ${id} は登録されていません\n`);
      return false;
    }
    if (installed.has(id)) {
      return true;
    }
    mark(id, "building");
    const ok = await installEnv(current, spec, recorder).catch(() => false);
    mark(id, ok ? "ready" : "failed");
    if (ok) {
      installed.add(id);
    }
    return ok;
  };
  return { ensure, states };
};

type EnsureEnv = ReturnType<typeof useInstaller>["ensure"];

export const useInstall =
  (linux: Linux, ensureEnv: EnsureEnv) =>
  (id: string): Promise<void> =>
    linux.enqueue(`${findEnv(catalog, id)?.title ?? id} をビルドしています`, async (env) => {
      await ensureEnv(env, id);
    });
type Prepare = (lesson: LessonSpec) => Promise<Draft>;

/** 選んでいる例の実行と停止。環境がまだなら先にビルドする */
export const useRunner = (
  linux: Linux,
  ensureEnv: EnsureEnv,
  recorder: Recorder,
  { lesson, prepare }: { lesson: () => LessonSpec | undefined; prepare: Prepare },
) => {
  const running = shallowRef<PipeProcess>();

  const perform = (current: LessonSpec): Promise<void> =>
    linux.enqueue(`${current.title} を実行しています`, async (env) => {
      if (!(await ensureEnv(env, current.env))) {
        return;
      }
      try {
        await runLesson(env, current, await prepare(current), recorder, (proc) => {
          running.value = proc;
        });
      } finally {
        running.value = undefined;
      }
    });

  /** 選んでいる例を実行する */
  const run = async (): Promise<void> => {
    const current = lesson();
    if (current !== undefined) {
      await perform(current);
    }
  };

  /** 実行中の例を止める */
  const stop = (): void => {
    running.value?.kill();
  };

  return { running, run, stop };
};
