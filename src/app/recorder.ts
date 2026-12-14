import { Temporal } from "temporal-polyfill-lite";
import { shallowRef } from "vue";

export interface Measurement {
  readonly id: number;
  readonly label: string;
  readonly ms: number;
  readonly note: string;
}

export type Stream = "stdout" | "stderr";

export interface OutputChunk {
  /** 実行の中での通し番号 */
  readonly id: number;
  readonly stream: Stream;
  readonly text: string;
}

/** 1 回の実行。出力が流れてくるたびに作り直す */
export interface RunRecord {
  readonly id: number;
  readonly title: string;
  readonly command: string;
  readonly chunks: readonly OutputChunk[];
  /** 終わるまで undefined。シグナルで終わったら null */
  readonly exitCode: number | null | undefined;
  readonly ms: number | undefined;
  /** 要約や期待との違い */
  readonly note: string;
}

/** 起動、組み立て、実行にかかった時間 */
const useMeasurements = () => {
  const measurements = shallowRef<readonly Measurement[]>([]);
  const record = (label: string, ms: number, note = ""): void => {
    measurements.value = [
      ...measurements.value,
      { id: measurements.value.length, label, ms, note },
    ];
  };
  /** 貼り付けやすい文字列にする */
  const report = (): string =>
    [
      `prayglound 計測 ${Temporal.Now.zonedDateTimeISO().toLocaleString("ja-JP")}`,
      `UA: ${navigator.userAgent}`,
      `cross-origin isolated: ${String(globalThis.crossOriginIsolated)}`,
      ...measurements.value.map((m) => `${m.label}: ${(m.ms / 1000).toFixed(2)} 秒 ${m.note}`),
    ].join("\n");
  const copyReport = (): Promise<void> => navigator.clipboard.writeText(report());
  return { measurements, record, report, copyReport };
};

/** 実行ごとの出力 */
const useRuns = () => {
  const runs = shallowRef<readonly RunRecord[]>([]);
  const update = (id: number, change: (run: RunRecord) => RunRecord): void => {
    runs.value = runs.value.map((run) => (run.id === id ? change(run) : run));
  };
  /** 実行を始める。返した id で出力と結果を足す */
  const startRun = (title: string, command: string): number => {
    const id = (runs.value.at(-1)?.id ?? -1) + 1;
    runs.value = [
      ...runs.value,
      { id, title, command, chunks: [], exitCode: undefined, ms: undefined, note: "" },
    ];
    return id;
  };
  /** 実行の出力を足す。同じ流れが続くときは 1 つにまとめる */
  const appendRun = (id: number, stream: Stream, text: string): void => {
    update(id, (run) => {
      const last = run.chunks.at(-1);
      const chunks =
        last?.stream === stream
          ? [...run.chunks.slice(0, -1), { ...last, text: last.text + text }]
          : [...run.chunks, { id: run.chunks.length, stream, text }];
      return { ...run, chunks };
    });
  };
  const finishRun = (
    id: number,
    result: { exitCode: number | null; ms: number; note: string },
  ): void => {
    update(id, (run) => ({ ...run, ...result }));
  };
  const clearRuns = (): void => {
    runs.value = [];
  };
  return { runs, startRun, appendRun, finishRun, clearRuns };
};

/** 計測、実行ごとの出力、組み立てのログの記録 */
export const useRecorder = () => {
  const buildLog = shallowRef("");
  const appendBuild = (text: string): void => {
    buildLog.value += text;
  };
  return { ...useMeasurements(), ...useRuns(), buildLog, appendBuild };
};

export type Recorder = ReturnType<typeof useRecorder>;
