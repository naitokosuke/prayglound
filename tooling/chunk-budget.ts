// ビルドした JS のチャンクが 500 kB (Vite の既定の上限) を超えたら警告する
// Vite の chunkSizeWarningLimit と違い、分けようのない 1 つの依存モジュールだけのチャンクは上限から外せる
// 上限は自分たちのコードとまとめ方にかけ続け、外す理由は exempt に書いて残す
import type { Plugin } from "vite-plus";

/** Vite の既定と同じ 500 kB (1 kB = 1000 バイト、圧縮前) */
export const CHUNK_LIMIT = 500_000;

export interface ChunkSize {
  readonly fileName: string;
  readonly bytes: number;
  readonly moduleIds: readonly string[];
}

export interface Exemption {
  /** チャンクに入っている唯一のモジュールのパスに一致させる */
  readonly module: RegExp;
  /** 外す理由 (警告を読む人向け) */
  readonly reason: string;
}

/** 1 つのモジュールだけでできていて、そのモジュールが外す対象なら上限から外す */
const isExempt = ({ moduleIds }: ChunkSize, exempt: readonly Exemption[]): boolean =>
  moduleIds.length === 1 && exempt.some((e) => moduleIds.every((id) => e.module.test(id)));

/** 上限を超え、外す対象でもないチャンクを返す */
export const oversizedChunks = (
  chunks: readonly ChunkSize[],
  exempt: readonly Exemption[],
  limit = CHUNK_LIMIT,
): ChunkSize[] => chunks.filter((chunk) => chunk.bytes > limit && !isExempt(chunk, exempt));

const kB = (bytes: number): string => `${(bytes / 1000).toFixed(2)} kB`;

export const chunkBudget = (exempt: readonly Exemption[]): Plugin => ({
  name: "prayglound:chunk-budget",
  apply: "build",
  generateBundle(_options, bundle) {
    const chunks = Object.values(bundle).flatMap((output) =>
      output.type === "chunk"
        ? [{ fileName: output.fileName, bytes: output.code.length, moduleIds: output.moduleIds }]
        : [],
    );
    for (const chunk of oversizedChunks(chunks, exempt)) {
      this.warn(
        `${chunk.fileName} が ${kB(chunk.bytes)} あり、上限の ${kB(CHUNK_LIMIT)} を超えている。` +
          "dynamic import() で使うときに読み込むか、分けられないなら理由を添えて exempt に加える",
      );
    }
  },
});
