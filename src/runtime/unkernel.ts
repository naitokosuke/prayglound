/**
 * unkernel で Environment を実装する
 *
 * ゲストが http://assets.prayglound.internal/<sha256> を取りにくると、ホストの assetSource が答える
 * それ以外の通信はまだつながない (Wisp の置き場所が決まったら policyBackend で足す)
 */
import { createKernel, fetchRoutes } from "unkernel";
import type {
  Environment,
  ExecOptions,
  ExecResult,
  PipeProcess,
  TerminalSession,
  TerminalSize,
} from "../core/environment.ts";
import { ASSET_HOST } from "../core/env-spec.ts";
import { fanout } from "./fanout.ts";

export type AssetSource = (sha256: string) => Promise<Response>;

export interface UnkernelEnvironmentOptions {
  /** 土台の OS の erofs イメージ。ブラウザでは URL、Node ではパス */
  readonly distro: string;
  readonly memoryMiB?: number;
  /** 変更を IndexedDB のデータディスクに残す (ブラウザだけ) */
  readonly persistent?: boolean;
  readonly assetSource: AssetSource;
  readonly log?: (message: string) => void;
}

type Kernel = Awaited<ReturnType<typeof createKernel>>;

const SHA_PATH = /^\/([0-9a-f]{64})$/u;

const answerAsset = async (source: AssetSource, request: Request): Promise<Response> => {
  const match = SHA_PATH.exec(new URL(request.url).pathname);
  if (match === null) {
    return new Response("not found\n", { status: 404 });
  }
  try {
    return await source(match[1]);
  } catch (error) {
    return new Response(`${String(error)}\n`, { status: 502 });
  }
};

/** 結果を捨てて終わりだけを待つ */
const settled = async (promise: Promise<unknown>): Promise<void> => {
  await promise;
};

const exitCodeOf = (end: { type: string; code?: number }): number | null =>
  end.type === "exit" && typeof end.code === "number" ? end.code : null;

class UnkernelEnvironment implements Environment {
  readonly #vm: Kernel;

  constructor(vm: Kernel) {
    this.#vm = vm;
  }

  async exec(argv: readonly string[], options: ExecOptions = {}): Promise<ExecResult> {
    const [file = "", ...args] = argv;
    if (argv.length === 0) {
      throw new Error("argv が空です");
    }
    const result = await this.#vm.exec(file, args, {
      cwd: options.cwd,
      input: options.input,
      env: options.env === undefined ? undefined : { ...options.env },
    });
    return { stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode };
  }

  async openTerminal(size: TerminalSize): Promise<TerminalSession> {
    const pty = await this.#vm.spawn("/bin/bash", ["-l"], { cols: size.cols, rows: size.rows });
    return {
      onOutput: fanout(pty.output),
      write: (data) => pty.write(data),
      resize: (next) => {
        pty.resize(next.cols, next.rows);
      },
      close: () => pty.close(),
      ended: settled(pty.ended),
    };
  }

  async spawnPipes(
    argv: readonly string[],
    options: Omit<ExecOptions, "input"> = {},
  ): Promise<PipeProcess> {
    const [file = "", ...args] = argv;
    if (argv.length === 0) {
      throw new Error("argv が空です");
    }
    const proc = await this.#vm.spawn(file, args, {
      pty: false,
      cwd: options.cwd,
      env: options.env === undefined ? undefined : { ...options.env },
    });
    const stdin = proc.stdin.getWriter();
    return {
      write: (data) => stdin.write(data),
      closeStdin: () => stdin.close(),
      onStdout: fanout(proc.stdout),
      onStderr: fanout(proc.stderr),
      kill: (signal) => {
        proc.kill(signal);
      },
      ended: proc.ended.then(exitCodeOf),
    };
  }

  async dispose(): Promise<void> {
    await this.#vm.stop();
  }
}

/** 変更をどう残すか。snapshot は別のタブがディスクを使っているので、このタブの変更は残らない */
export type Persistence = "persistent" | "snapshot" | "none";

/**
 * データディスクを使ってよいかを Web Locks で決める
 *
 * IndexedDB のデータディスクは 1 つのタブだけが書く約束 (unkernel の DataDiskSpec)。ロックはページが閉じるまで持ち続ける
 */
const claimDataDisk = (): Promise<Persistence> =>
  new Promise((resolve) => {
    const request = navigator.locks.request(
      "prayglound:kwdata",
      { ifAvailable: true },
      async (lock) => {
        resolve(lock === null ? "snapshot" : "persistent");
        if (lock !== null) {
          await new Promise<void>((release) => {
            addEventListener("pagehide", () => {
              release();
            });
          });
        }
      },
    );
    request.catch(() => {
      resolve("snapshot");
    });
  });

export interface BootedEnvironment {
  readonly env: Environment;
  readonly persistence: Persistence;
}

/** Linux を起動して Environment を返す */
export const bootUnkernel = async (
  options: UnkernelEnvironmentOptions,
): Promise<BootedEnvironment> => {
  const persistence: Persistence = options.persistent === true ? await claimDataDisk() : "none";
  const net = fetchRoutes(undefined, {
    [ASSET_HOST]: (request: Request) => answerAsset(options.assetSource, request),
  });
  const vm = await createKernel({
    distro: options.distro,
    memoryMiB: options.memoryMiB ?? 2048,
    net,
    disks: persistence === "none" ? [] : [{ kind: "data", template: "bundled", mode: persistence }],
    log: options.log,
  });
  return { env: new UnkernelEnvironment(vm), persistence };
};
