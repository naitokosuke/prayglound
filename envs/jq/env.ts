import type { EnvSpec } from "../../src/core/env-spec.ts";

/**
 * jq の環境
 *
 * 公式の静的リンクのバイナリ (aarch64) を 1 つ置くだけの、いちばん小さな環境
 * GitHub Releases は CORS を許さないので、配信元の /mirror/ に置く (scripts/fetch-assets.ts)
 * sha256 は jq-1.8.1 の sha256sum.txt と照らした
 */
export const jq: EnvSpec = {
  id: "jq",
  title: "jq",
  tagline: "JSON を絞り込み、作り変える",
  badge: { label: "jq", hue: 55 },
  assets: [
    {
      name: "jq-linux-arm64",
      url: "https://github.com/jqlang/jq/releases/download/jq-1.8.1/jq-linux-arm64",
      sha256: "6bc62f25981328edd3cfcfe6fe51b073f2d7e7710d7ef7fcdac28d4e384fc3d4",
      size: 1_797_872,
    },
  ],
  setup: [
    "mkdir -p bin",
    'cp "$ASSETS/jq-linux-arm64" bin/jq',
    "chmod +x bin/jq",
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/jq" "$HOME/.local/bin/jq"',
  ],
  ready: '"$PREFIX/bin/jq" --version',
};
