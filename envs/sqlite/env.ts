import type { EnvSpec } from "../../src/core/env-spec.ts";
import { condaForge, unpackConda } from "../conda-forge.ts";
import { libsqlite, libzlib, ncurses, readline } from "../conda-libs.ts";

const conda = [
  condaForge(
    "linux-aarch64",
    "sqlite-3.55.0-h363059a_100.conda",
    "5b26fc8359c0240704da6679e003782812435bd58dd469ca9fb167d26ebcc74d",
    237_102,
  ),
  libsqlite,
  libzlib,
  ncurses,
  readline,
];

export const sqlite: EnvSpec = {
  id: "sqlite",
  title: "SQLite",
  tagline: "sqlite3 で SQL を試す。ウィンドウ関数も再帰 CTE も使える",
  badge: { label: "SQL", hue: 205 },
  assets: conda,
  setup: [
    ...unpackConda(conda),
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/sqlite3" "$HOME/.local/bin/sqlite3"',
  ],
  ready: `"$PREFIX/bin/sqlite3" :memory: 'select sqlite_version()'`,
};
