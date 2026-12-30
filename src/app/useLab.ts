import { shallowRef, watch } from "vue";
import type { BrowserSupport } from "../runtime/support.ts";
import { useRecorder } from "./recorder.ts";
import { parseRoute } from "./share.ts";
import { useChecks } from "./useChecks.ts";
import { useDraft } from "./useDraft.ts";
import { useLanguageServer } from "./useLanguageServer.ts";
import { useLinux } from "./useLinux.ts";
import { useInstall, useInstaller, useRunner } from "./useRunner.ts";
import { restoreShared, shareUrl, useSelection } from "./useSelection.ts";

/**
 * 画面を開くと Linux を起動し、選んだ環境をビルドする
 * 例の実行は順番待ちに入れ、起動とビルドが済んでから行う
 */
export const useLab = () => {
  const support = shallowRef<BrowserSupport>();
  const recorder = useRecorder();
  const linux = useLinux(recorder);
  const route = parseRoute(location.hash);
  const selection = useSelection(route);
  const { forRun, loaded, restore, ...draft } = useDraft(selection.lesson);
  const { ensure: ensureEnv, states: envStates } = useInstaller(recorder);
  const checks = useChecks(linux.enqueue, ensureEnv);
  void restoreShared(route, loaded, restore);
  const target = { lesson: selection.lesson, prepare: forRun };
  const runner = useRunner(linux, ensureEnv, recorder, target);
  const language = useLanguageServer(linux.enqueue, ensureEnv, forRun, recorder.appendBuild);

  const install = useInstall(linux, ensureEnv);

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
    persistence: linux.persistence,
    envStates,
    ...checks,
    shareUrl: () => shareUrl(selection, draft.draft.value),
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
