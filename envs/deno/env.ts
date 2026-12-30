import type { EnvSpec } from "../../src/core/env-spec.ts";

const archive = {
  name: "deno-2.9.10-aarch64-unknown-linux-gnu.zip",
  url: "https://github.com/denoland/deno/releases/download/v2.9.10/deno-aarch64-unknown-linux-gnu.zip",
  sha256: "1bd35139f9c0834e9b79d251584109cbe645954262f6378de313dae527d98e2c",
  size: 40_843_093,
};

export const deno: EnvSpec = {
  id: "deno",
  title: "Deno",
  tagline: "TypeScript をそのまま動かす。許可したことだけができる",
  badge: { label: "De", hue: 165 },
  assets: [archive],
  setup: [
    "mkdir -p bin",
    `unzip -q -o "$ASSETS/${archive.name}" deno -d bin`,
    "chmod +x bin/deno",
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/deno" "$HOME/.local/bin/deno"',
  ],
  ready: '"$PREFIX/bin/deno" --version',
};
