import { computed, shallowRef, watch } from "vue";
import { findEnv, lessonsFor } from "../core/catalog.ts";
import { type Environment, type TerminalSession, writeTextFile } from "../core/environment.ts";
import { type EnvSpec, installScript } from "../core/env-spec.ts";
import {
  checkExpect,
  type LessonSpec,
  lessonDir,
  lessonScript,
  summarize,
} from "../core/lesson-spec.ts";
import type { BrowserSupport } from "../runtime/support.ts";
import type { Persistence } from "../runtime/unkernel.ts";
import { browserAssetSource } from "./assets.ts";
import { catalog } from "./catalog.ts";
import { type Draft, useDraft } from "./useDraft.ts";

export type Phase = "idle" | "booting" | "ready" | "busy" | "failed";

export interface Measurement {
  readonly id: number;
  readonly label: string;
  readonly ms: number;
  readonly note: string;
}

const now = (): number => performance.now();
const PERSISTENCE_NOTE: Record<Persistence, string> = {
  persistent: "変更を IndexedDB に保存",
  snapshot: "別のタブが使用中のため保存なし",
  none: "保存なし",
};

/** 計測結果と出力の記録 */
const useRecorder = () => {
  const measurements = shallowRef<readonly Measurement[]>([]);
  const log = shallowRef("");
  const record = (label: string, ms: number, note = ""): void => {
    measurements.value = [
      ...measurements.value,
      { id: measurements.value.length, label, ms, note },
    ];
  };
  const append = (text: string): void => {
    log.value += text;
  };
  /** 貼り付けやすい文字列にする */
  const report = (): string =>
    [
      `prayglound 計測 ${new Date().toLocaleString("ja-JP")}`,
      `UA: ${navigator.userAgent}`,
      `cross-origin isolated: ${String(globalThis.crossOriginIsolated)}`,
      ...measurements.value.map((m) => `${m.label}: ${(m.ms / 1000).toFixed(2)} 秒 ${m.note}`),
    ].join("\n");
  return { measurements, log, record, append, report };
};

/** パイプで実行し、出力を流しながら標準出力の全体も返す */
const runScript = async (
  env: Environment,
  script: string,
  append: (text: string) => void,
): Promise<{ code: number | null; stdout: string }> => {
  const proc = await env.spawnPipes(["/bin/sh", "-c", script]);
  const out = new TextDecoder();
  const err = new TextDecoder();
  let stdout = "";
  proc.onStdout((bytes) => {
    const text = out.decode(bytes, { stream: true });
    stdout += text;
    append(text);
  });
  proc.onStderr((bytes) => {
    append(err.decode(bytes, { stream: true }));
  });
  await proc.closeStdin();
  return { code: await proc.ended, stdout };
};

type Recorder = ReturnType<typeof useRecorder>;

/** 環境を組み立てる。組み立て済みなら確かめるだけ。組み立てられたら true */
const installEnv = async (
  env: Environment,
  spec: EnvSpec,
  { record, append }: Recorder,
): Promise<boolean> => {
  const t0 = now();
  const { code, stdout } = await runScript(env, installScript(spec), append);
  const note = stdout.includes("組み立て済み") ? "組み立て済みを確認しただけ" : "取得と展開";
  record(`${spec.title} の組み立て`, now() - t0, `${note}、終了コード ${String(code)}`);
  return code === 0;
};

/** 写しのファイルを置いて実行し、要約と期待との違いを記録する */
const runLesson = async (
  env: Environment,
  lesson: LessonSpec,
  draft: Draft,
  { record, append }: Recorder,
): Promise<void> => {
  await Promise.all(
    draft.files.map((file) =>
      writeTextFile(env, `${lessonDir(lesson)}/${file.name}`, file.content),
    ),
  );
  const t0 = now();
  const { code, stdout } = await runScript(
    env,
    lessonScript({ ...lesson, run: draft.run }),
    append,
  );
  const ms = now() - t0;
  const summary = summarize(lesson, stdout);
  const label = lesson.summary?.label ?? "要約";
  const expectation = draft.edited
    ? ["書き換えて実行"]
    : checkExpect(lesson, { exitCode: code, stdout }).map((error) => `期待と違う: ${error}`);
  const notes = [
    ...(summary === undefined ? [] : [`${label} ${summary === "" ? "不明" : summary}`]),
    `終了コード ${String(code)}`,
    ...expectation,
  ];
  record(lesson.title, ms, notes.join("、"));
};

/** Linux を起動して端末を開く。起動と最初のコマンドの時間を記録する */
const startLinux = async (
  persistent: boolean,
  record: (label: string, ms: number, note?: string) => void,
): Promise<{ env: Environment; terminal: TerminalSession }> => {
  const t0 = now();
  // unkernel は 1 MB を超える。最初の描画を待たせないよう、使うときに読み込む
  const { bootUnkernel } = await import("../runtime/unkernel.ts");
  const { env, persistence } = await bootUnkernel({
    distro: `${import.meta.env.BASE_URL}distros/debian.erofs`,
    persistent,
    assetSource: browserAssetSource,
  });
  record("Linux の起動", now() - t0, PERSISTENCE_NOTE[persistence]);
  const t1 = now();
  await env.exec(["/bin/true"]);
  record("最初のコマンド", now() - t1);
  return { env, terminal: await env.openTerminal({ cols: 100, rows: 30 }) };
};

/** Linux の起動と、起動したあとの作業の順番待ち */
const useLinux = (recorder: Recorder) => {
  const phase = shallowRef<Phase>("idle");
  const terminal = shallowRef<TerminalSession>();
  const persistent = new URLSearchParams(location.search).get("fresh") !== "1";
  let env: Environment | undefined;

  const boot = async (): Promise<void> => {
    phase.value = "booting";
    try {
      const started = await startLinux(persistent, recorder.record);
      env = started.env;
      terminal.value = started.terminal;
      phase.value = "ready";
    } catch (error) {
      recorder.append(`起動に失敗: ${String(error)}\n`);
      phase.value = "failed";
    }
  };

  /** 起動していれば作業を 1 つ行う。失敗は出力に書いて、次の作業を受け付ける */
  const step = async (task: (current: Environment) => Promise<void>): Promise<void> => {
    if (env === undefined) {
      return;
    }
    phase.value = "busy";
    try {
      await task(env);
    } catch (error) {
      recorder.append(`\n失敗: ${String(error)}\n`);
    }
    phase.value = "ready";
  };

  return { phase, terminal, boot, step };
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

/** 環境を組み立てる。このページで組み立てを確かめた環境は、force でない限り飛ばす */
const useInstaller = (recorder: Recorder) => {
  const installed = new Set<string>();
  return async (current: Environment, id: string, force = false): Promise<boolean> => {
    const spec = findEnv(catalog, id);
    if (spec === undefined) {
      recorder.append(`\n環境 ${id} は登録されていません\n`);
      return false;
    }
    if (installed.has(id) && !force) {
      return true;
    }
    const ok = await installEnv(current, spec, recorder);
    if (ok) {
      installed.add(id);
    }
    return ok;
  };
};

/** 起動、環境の組み立て、例の実行を行い、それぞれの時間を記録する */
export const useLab = () => {
  const support = shallowRef<BrowserSupport>();
  const recorder = useRecorder();
  const { phase, terminal, boot, step } = useLinux(recorder);
  const selection = useSelection();
  const { forRun, ...draft } = useDraft(selection.lesson);
  const ensureEnv = useInstaller(recorder);

  /** 選んだ環境を組み立てる。組み立てた道具は端末からも使える */
  const install = (): Promise<void> =>
    step(async (current) => {
      await ensureEnv(current, selection.envId.value, true);
    });

  /** 選んだ例を実行する。環境がまだなら先に組み立てる */
  const run = (): Promise<void> =>
    step(async (current) => {
      const lesson = selection.lesson();
      if (lesson !== undefined && (await ensureEnv(current, lesson.env))) {
        await runLesson(current, lesson, await forRun(lesson), recorder);
      }
    });

  const inspect = async (): Promise<void> => {
    // 対応状況を調べるにも unkernel が要る。画面を出してから読み込む
    const { checkBrowserSupport } = await import("../runtime/support.ts");
    support.value = await checkBrowserSupport();
  };

  return {
    phase,
    support,
    terminal,
    ...selection,
    ...draft,
    ...recorder,
    inspect,
    boot,
    install,
    run,
  };
};
