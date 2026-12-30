import { computed, shallowRef } from "vue";
import type { Environment, TerminalSession } from "../core/environment.ts";
import type { Persistence } from "../runtime/unkernel.ts";
import type { Recorder } from "./recorder.ts";
import { startLinux } from "./steps.ts";

/**
 * - checking: ブラウザを調べている
 * - unsupported: このブラウザでは起動できない
 * - booting: Linux を起動している
 * - ready: 作業を受け付けられる
 * - busy: ビルドか実行をしている
 * - failed: 起動に失敗した
 */
export type Phase = "checking" | "unsupported" | "booting" | "ready" | "busy" | "failed";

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
export const useLinux = (recorder: Recorder) => {
  const state = shallowRef<"checking" | "unsupported" | "booting" | "booted" | "failed">(
    "checking",
  );
  const terminal = shallowRef<TerminalSession>();
  const persistence = shallowRef<Persistence>();
  const persistent = new URLSearchParams(location.search).get("fresh") !== "1";
  const { promise: booted, resolve: settle } = Promise.withResolvers<Environment | undefined>();
  const queue = useQueue(recorder, booted);

  const boot = async (): Promise<void> => {
    state.value = "booting";
    try {
      const started = await startLinux(persistent, recorder.record);
      terminal.value = started.terminal;
      persistence.value = started.persistence;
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

  return {
    phase,
    activity: queue.activity,
    terminal,
    persistence,
    boot,
    unsupported,
    enqueue: queue.enqueue,
  };
};

export type Linux = ReturnType<typeof useLinux>;
