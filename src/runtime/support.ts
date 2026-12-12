import { checkSupport } from "unkernel";

export interface BrowserSupport {
  /** unkernel が起動できる (WebAssembly と JSPI) */
  readonly bootable: boolean;
  /** 複数 CPU と SharedArrayBuffer に要る */
  readonly crossOriginIsolated: boolean;
  readonly problems: readonly string[];
}

/** このブラウザで Linux を起動できるかを調べる */
export const checkBrowserSupport = async (): Promise<BrowserSupport> => {
  const report = await checkSupport();
  return {
    bootable: report.ok,
    crossOriginIsolated: globalThis.crossOriginIsolated,
    problems: report.problems,
  };
};
