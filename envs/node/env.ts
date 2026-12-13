import type { EnvSpec } from "../../src/core/env-spec.ts";

/**
 * Node.js の環境 (JavaScript と TypeScript)
 *
 * 組み立てると node が使える (~/.local/bin/node)。TypeScript は node がそのまま型を外して動かす
 * nodejs.org の公式バイナリ (linux-arm64) を使う。nodejs.org は CORS を許すのでブラウザが直接取れる
 * sha256 は v24.24.0 の SHASUMS256.txt と照らした
 * npm は入るが、Linux の中から registry には届かない (README の既知の制限)
 */
export const node: EnvSpec = {
  id: "node",
  title: "Node.js 24 (JavaScript、TypeScript)",
  assets: [
    {
      name: "node-v24.24.0-linux-arm64.tar.xz",
      url: "https://nodejs.org/dist/v24.24.0/node-v24.24.0-linux-arm64.tar.xz",
      sha256: "1d72b6c0f94bed300f455af7a57c373b1b899cf6768c51176b336a200db5de31",
      size: 31_173_808,
    },
  ],
  setup: [
    'tar -xJf "$ASSETS/node-v24.24.0-linux-arm64.tar.xz" --strip-components=1',
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/node" "$HOME/.local/bin/node"',
  ],
  ready: '"$PREFIX/bin/node" --version',
};
