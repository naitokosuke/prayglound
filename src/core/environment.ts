/**
 * ブラウザ内の Linux への接続口
 *
 * アプリはこの型だけを通して道具を動かす。Java や TLC の名前はここに出てこない
 * 実装は src/runtime にあり、今は unkernel だけを使う
 */

/** exec の結果 */
export interface ExecResult {
  readonly stdout: string;
  readonly stderr: string;
  /** 終了コード。シグナルで終わったときは null */
  readonly exitCode: number | null;
}

export interface ExecOptions {
  readonly cwd?: string;
  /** 標準入力に渡す文字列。渡したあと EOF になる */
  readonly input?: string;
  readonly env?: Readonly<Record<string, string>>;
}

/** 購読をやめる関数 */
export type Unsubscribe = () => void;

/** 出力の受け取り口。最初の購読より前の出力は捨てずに渡す */
export type OutputListener = (bytes: Uint8Array) => void;

/** 端末の大きさ (文字数) */
export interface TerminalSize {
  readonly cols: number;
  readonly rows: number;
}

/** pty につないだ対話用の端末 */
export interface TerminalSession {
  /** 端末に出たバイト列を受け取る */
  onOutput(listener: OutputListener): Unsubscribe;
  write(data: string): Promise<void>;
  resize(size: TerminalSize): void;
  close(): Promise<void>;
  /** 端末のプログラムが終わると解決する */
  readonly ended: Promise<void>;
}

/** パイプにつないだプロセス。言語サーバのように機械同士で話すときに使う */
export interface PipeProcess {
  write(data: Uint8Array | string): Promise<void>;
  /** 標準入力を閉じる (プログラムは EOF を読む) */
  closeStdin(): Promise<void>;
  onStdout(listener: OutputListener): Unsubscribe;
  onStderr(listener: OutputListener): Unsubscribe;
  kill(signal?: string): void;
  /** 終了コード。シグナルで終わったときは null */
  readonly ended: Promise<number | null>;
}

/** 起動までの段階。画面に進み具合を出すために使う */
export type BootPhase = "kernel" | "distro" | "booted";

export interface Environment {
  exec(argv: readonly string[], options?: ExecOptions): Promise<ExecResult>;
  openTerminal(size: TerminalSize): Promise<TerminalSession>;
  spawnPipes(argv: readonly string[], options?: Omit<ExecOptions, "input">): Promise<PipeProcess>;
  dispose(): Promise<void>;
}

/** シェルの一文を実行する。Environment に足す便利関数 */
export const sh = (env: Environment, script: string, options?: ExecOptions): Promise<ExecResult> =>
  env.exec(["/bin/sh", "-c", script], options);

/** シェルで使う単一引用符の文字列にする */
export const shellQuote = (value: string): string => `'${value.replaceAll("'", `'\\''`)}'`;

/** ゲストにテキストのファイルを書く。親ディレクトリも作る */
export const writeTextFile = async (
  env: Environment,
  path: string,
  text: string,
): Promise<void> => {
  const quoted = shellQuote(path);
  const result = await sh(env, `mkdir -p "$(dirname ${quoted})" && cat > ${quoted}`, {
    input: text,
  });
  if (result.exitCode !== 0) {
    throw new Error(`${path} を書けませんでした: ${result.stderr}`);
  }
};
