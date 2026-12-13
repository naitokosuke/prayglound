import { shallowRef } from "vue";
import { type Environment, type TerminalSession, writeTextFile } from "../core/environment.ts";
import { installScript } from "../core/env-spec.ts";
import type { BrowserSupport } from "../runtime/support.ts";
import type { Persistence } from "../runtime/unkernel.ts";
import { tlaTlc } from "../../envs/tla-tlc/env.ts";
import dieHardCfg from "../../lessons/diehard/DieHard.cfg?raw";
import dieHardTla from "../../lessons/diehard/DieHard.tla?raw";
import { browserAssetSource } from "./assets.ts";

export type Phase = "idle" | "booting" | "ready" | "busy" | "failed";

export interface Measurement {
  readonly id: number;
  readonly label: string;
  readonly ms: number;
  readonly note: string;
}

const now = (): number => performance.now();
const STATES = /(\d+) distinct states found/u;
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

/** TLA+ の環境を組み立てる。組み立て済みなら確かめるだけ */
const installTla = async (env: Environment, { record, append }: Recorder): Promise<void> => {
  const t0 = now();
  const { code, stdout } = await runScript(env, installScript(tlaTlc), append);
  const note = stdout.includes("組み立て済み") ? "組み立て済みを確認しただけ" : "取得と展開";
  record(`${tlaTlc.title} の組み立て`, now() - t0, `${note}、終了コード ${String(code)}`);
};

/** DieHard を TLC で検査する */
const runDieHard = async (env: Environment, { record, append }: Recorder): Promise<void> => {
  await writeTextFile(env, "/home/user/lessons/diehard/DieHard.tla", dieHardTla);
  await writeTextFile(env, "/home/user/lessons/diehard/DieHard.cfg", dieHardCfg);
  const t0 = now();
  const { code, stdout } = await runScript(
    env,
    `cd ~/lessons/diehard && ${tlaTlc.smoke ?? "true"}`,
    append,
  );
  const states = STATES.exec(stdout)?.[1] ?? "不明";
  record("DieHard の検査 (TLC)", now() - t0, `状態数 ${states}、終了コード ${String(code)}`);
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

/** 起動、環境の組み立て、検査を順に行い、それぞれの時間を記録する */
export const useLab = () => {
  const phase = shallowRef<Phase>("idle");
  const support = shallowRef<BrowserSupport>();
  const terminal = shallowRef<TerminalSession>();
  const recorder = useRecorder();
  const { record, append } = recorder;
  const persistent = new URLSearchParams(location.search).get("fresh") !== "1";
  let env: Environment | undefined;

  const step = async (task: (current: Environment) => Promise<void>): Promise<void> => {
    if (env === undefined) {
      return;
    }
    phase.value = "busy";
    try {
      await task(env);
    } catch (error) {
      append(`\n失敗: ${String(error)}\n`);
    }
    phase.value = "ready";
  };

  const boot = async (): Promise<void> => {
    phase.value = "booting";
    try {
      const started = await startLinux(persistent, record);
      env = started.env;
      terminal.value = started.terminal;
      phase.value = "ready";
    } catch (error) {
      append(`起動に失敗: ${String(error)}\n`);
      phase.value = "failed";
    }
  };

  const install = (): Promise<void> => step((current) => installTla(current, recorder));
  const checkDieHard = (): Promise<void> => step((current) => runDieHard(current, recorder));

  const inspect = async (): Promise<void> => {
    // 対応状況を調べるにも unkernel が要る。画面を出してから読み込む
    const { checkBrowserSupport } = await import("../runtime/support.ts");
    support.value = await checkBrowserSupport();
  };

  return { phase, support, terminal, ...recorder, inspect, boot, install, checkDieHard };
};
