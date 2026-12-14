import { computed, shallowRef, watch } from "vue";
import { findEnv, lessonsFor } from "../core/catalog.ts";
import type { Environment, PipeProcess, TerminalSession } from "../core/environment.ts";
import type { LessonSpec } from "../core/lesson-spec.ts";
import type { BrowserSupport } from "../runtime/support.ts";
import { catalog } from "./catalog.ts";
import { type Recorder, useRecorder } from "./recorder.ts";
import { installEnv, runLesson, startLinux } from "./steps.ts";
import { type Draft, useDraft } from "./useDraft.ts";
import { useLanguageServer } from "./useLanguageServer.ts";

/**
 * - checking: ブラウザを調べている
 * - unsupported: このブラウザでは起動できない
 * - booting: Linux を起動している
 * - ready: 作業を受け付けられる
 * - busy: ビルドか実行をしている
 * - failed: 起動に失敗した
 */
export type Phase = "checking" | "unsupported" | "booting" | "ready" | "busy" | "failed";

const envTitle = (id: string): string => findEnv(catalog, id)?.title ?? id;

/**
 * 起動したあとの作業の順番待ち
 * 作業は起動を待ってから 1 つずつ行う。起動前に頼まれた作業も、起動したら行う
 */
const useQueue = (recorder: Recorder, booted: Promise<Environment | undefined>) => {
  const busy = shallowRef(false);
  /** いま行っている作業の説明 */
  const activity = shallowRef("");
  let tail = Promise.resolve();
  let pending = 0;

  const perform = async (label: string, task: (env: Environment) => Promise<void>) => {
    const env = await booted;
    if (env !== undefined) {
      busy.value = true;
      activity.value = label;
      try {
        await task(env);
      } catch (error) {
        recorder.appendBuild(`\n${label}: 失敗 ${String(error)}\n`);
      }
    }
    pending -= 1;
    if (pending === 0) {
      busy.value = false;
      activity.value = "";
    }
  };

  /** 作業を順番待ちに入れる。失敗はビルドログに書いて、次の作業へ進む */
  const enqueue = (label: string, task: (env: Environment) => Promise<void>): Promise<void> => {
    pending += 1;
    const next = tail.then(() => perform(label, task));
    tail = next;
    return next;
  };

  return { busy, activity, enqueue };
};

/** Linux の起動。起動するまでは作業を待たせる */
const useLinux = (recorder: Recorder) => {
  const state = shallowRef<"checking" | "unsupported" | "booting" | "booted" | "failed">(
    "checking",
  );
  const terminal = shallowRef<TerminalSession>();
  const persistent = new URLSearchParams(location.search).get("fresh") !== "1";
  const { promise: booted, resolve: settle } = Promise.withResolvers<Environment | undefined>();
  const queue = useQueue(recorder, booted);

  const boot = async (): Promise<void> => {
    state.value = "booting";
    try {
      const started = await startLinux(persistent, recorder.record);
      terminal.value = started.terminal;
      state.value = "booted";
      settle(started.env);
    } catch (error) {
      recorder.appendBuild(`起動に失敗: ${String(error)}\n`);
      state.value = "failed";
      settle(undefined);
    }
  };

  const unsupported = (): void => {
    state.value = "unsupported";
    settle(undefined);
  };

  const phase = computed<Phase>(() => {
    if (state.value !== "booted") {
      return state.value;
    }
    return queue.busy.value ? "busy" : "ready";
  });

  return { phase, activity: queue.activity, terminal, boot, unsupported, enqueue: queue.enqueue };
};

/** 環境と例の選択。環境を替えると、その環境の最初の例を選び直す */
const useSelection = () => {
  const envId = shallowRef(catalog.envs[0]?.id ?? "");
  const lessons = computed(() => lessonsFor(catalog, envId.value));
  const lessonId = shallowRef(lessons.value[0]?.id ?? "");
  watch(envId, () => {
    lessonId.value = lessons.value[0]?.id ?? "";
  });
  const lesson = (): LessonSpec | undefined =>
    lessons.value.find((candidate) => candidate.id === lessonId.value);
  return { envs: catalog.envs, envId, lessons, lessonId, lesson };
};

/** 環境をビルドする。このページでビルドを確かめた環境は飛ばす */
const useInstaller = (recorder: Recorder) => {
  const installed = new Set<string>();
  return async (current: Environment, id: string): Promise<boolean> => {
    const spec = findEnv(catalog, id);
    if (spec === undefined) {
      recorder.appendBuild(`\n環境 ${id} は登録されていません\n`);
      return false;
    }
    if (installed.has(id)) {
      return true;
    }
    const ok = await installEnv(current, spec, recorder);
    if (ok) {
      installed.add(id);
    }
    return ok;
  };
};

type Linux = ReturnType<typeof useLinux>;
type EnsureEnv = ReturnType<typeof useInstaller>;
type Prepare = (lesson: LessonSpec) => Promise<Draft>;

/** 選んでいる例の実行と停止。環境がまだなら先にビルドする */
const useRunner = (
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

/**
 * 画面を開くと Linux を起動し、選んだ環境をビルドする
 * 例の実行は順番待ちに入れ、起動とビルドが済んでから行う
 */
export const useLab = () => {
  const support = shallowRef<BrowserSupport>();
  const recorder = useRecorder();
  const linux = useLinux(recorder);
  const selection = useSelection();
  const { forRun, ...draft } = useDraft(selection.lesson);
  const ensureEnv = useInstaller(recorder);
  const target = { lesson: selection.lesson, prepare: forRun };
  const runner = useRunner(linux, ensureEnv, recorder, target);
  const language = useLanguageServer(linux.enqueue, ensureEnv, forRun, recorder.appendBuild);

  const install = (id: string): Promise<void> =>
    linux.enqueue(`${envTitle(id)} をビルドしています`, async (env) => {
      await ensureEnv(env, id);
    });

  /** ブラウザを調べ、起動できれば起動して、選んでいる環境をビルドする */
  const start = async (): Promise<void> => {
    // 対応状況を調べるにも unkernel が要る。画面を出してから読み込む
    const { checkBrowserSupport } = await import("../runtime/support.ts");
    support.value = await checkBrowserSupport();
    if (!support.value.bootable) {
      linux.unsupported();
      return;
    }
    void install(selection.envId.value);
    watch(selection.envId, (id) => void install(id));
    language.follow(selection.lesson);
    await linux.boot();
  };

  return {
    phase: linux.phase,
    activity: linux.activity,
    terminal: linux.terminal,
    running: runner.running,
    stop: runner.stop,
    server: language.server,
    support,
    ...selection,
    ...draft,
    ...recorder,
    start,
    run: runner.run,
  };
};
