import type { EnvSpec } from "../../src/core/env-spec.ts";

export const awk: EnvSpec = {
  id: "awk",
  title: "AWK",
  tagline: "行と列でテキストを集計する。Debian の mawk をそのまま使う",
  badge: { label: "awk", hue: 95 },
  assets: [],
  setup: [],
  ready: "awk -W version",
};
