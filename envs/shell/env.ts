import type { EnvSpec } from "../../src/core/env-spec.ts";

/**
 * シェル (bash) の環境
 *
 * Debian に最初からある bash と、awk、sed、grep などの道具をそのまま使う。取得するものはない
 */
export const shell: EnvSpec = {
  id: "shell",
  title: "シェル (bash)",
  assets: [],
  setup: [],
  ready: "bash --version",
};
