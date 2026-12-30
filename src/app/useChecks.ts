import { computed, shallowRef } from "vue";
import type { Environment } from "../core/environment.ts";
import type { LessonSpec } from "../core/lesson-spec.ts";
import { catalog } from "./catalog.ts";
import { checkLesson } from "./steps.ts";
import { loadDraft } from "./useDraft.ts";

export type CheckStatus = "idle" | "queued" | "running" | "passed" | "failed";

export interface CheckResult {
  readonly status: CheckStatus;
  readonly detail: string;
  readonly ms?: number;
}

type Enqueue = (label: string, task: (env: Environment) => Promise<void>) => Promise<void>;
type EnsureEnv = (env: Environment, id: string) => Promise<boolean>;

const IDLE: CheckResult = { status: "idle", detail: "" };

const summaryText = (lesson: LessonSpec, summary: string | undefined): string =>
  summary === undefined || summary === "" ? "" : `${lesson.summary?.label ?? "要約"} ${summary}`;

const judge = async (
  env: Environment,
  lesson: LessonSpec,
  ensureEnv: EnsureEnv,
): Promise<CheckResult> => {
  if (!(await ensureEnv(env, lesson.env))) {
    return { status: "failed", detail: "環境をビルドできませんでした" };
  }
  const { files } = await loadDraft(lesson, 0);
  const outcome = await checkLesson(env, lesson, files);
  return outcome.errors.length === 0
    ? { status: "passed", detail: summaryText(lesson, outcome.summary), ms: outcome.ms }
    : { status: "failed", detail: outcome.errors.join("、"), ms: outcome.ms };
};

export const useChecks = (enqueue: Enqueue, ensureEnv: EnsureEnv) => {
  const results = shallowRef<ReadonlyMap<string, CheckResult>>(new Map());

  const set = (id: string, result: CheckResult): void => {
    results.value = new Map(results.value).set(id, result);
  };

  const check = (lesson: LessonSpec): void => {
    const current = results.value.get(lesson.id)?.status;
    if (current === "queued" || current === "running") {
      return;
    }
    set(lesson.id, { status: "queued", detail: "" });
    void enqueue(`${lesson.title} を検査しています`, async (env) => {
      try {
        set(lesson.id, { status: "running", detail: "" });
        set(lesson.id, await judge(env, lesson, ensureEnv));
      } catch (error) {
        set(lesson.id, { status: "failed", detail: String(error) });
      }
    });
  };

  const checkAll = (): void => {
    for (const lesson of catalog.lessons) {
      check(lesson);
    }
  };

  const checkOne = (id: string): void => {
    const lesson = catalog.lessons.find((candidate) => candidate.id === id);
    if (lesson !== undefined) {
      check(lesson);
    }
  };

  const checks = computed(() =>
    catalog.lessons.map((lesson) => ({ lesson, result: results.value.get(lesson.id) ?? IDLE })),
  );

  return { checks, checkAll, checkOne };
};
