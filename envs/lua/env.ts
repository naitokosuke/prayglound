import type { EnvSpec } from "../../src/core/env-spec.ts";
import { condaForge, unpackConda } from "../conda-forge.ts";
import { ncurses, readline } from "../conda-libs.ts";

const conda = [
  condaForge(
    "linux-aarch64",
    "lua-5.4.8-hb90f787_1.conda",
    "3b56438d1fc0a658ae7ec19255387dd939f1be7e5f1e6da1768e9ccfa0b41d39",
    230_264,
  ),
  ncurses,
  readline,
];

export const lua: EnvSpec = {
  id: "lua",
  title: "Lua",
  tagline: "Lua 5.4。テーブルとコルーチンの小さな言語",
  badge: { label: "Lua", hue: 265 },
  assets: conda,
  setup: [
    ...unpackConda(conda),
    'mkdir -p "$HOME/.local/bin"',
    'ln -sf "$PREFIX/bin/lua" "$HOME/.local/bin/lua"',
    'ln -sf "$PREFIX/bin/luac" "$HOME/.local/bin/luac"',
  ],
  ready: '"$PREFIX/bin/lua" -v && "$PREFIX/bin/luac" -v',
};
