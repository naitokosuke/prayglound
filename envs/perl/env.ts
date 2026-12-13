import type { EnvSpec } from "../../src/core/env-spec.ts";

/**
 * Perl の環境
 *
 * Debian に最初からある perl (5.40) をそのまま使う。取得するものはない
 */
export const perl: EnvSpec = {
  id: "perl",
  title: "Perl",
  assets: [],
  setup: [],
  ready: "perl -v",
};
