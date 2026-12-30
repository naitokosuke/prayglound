import type { EnvSpec } from "../../src/core/env-spec.ts";
import { condaForge, unpackConda } from "../conda-forge.ts";
import { libffi, libzlib, ncurses, openssl, readline } from "../conda-libs.ts";

const conda = [
  condaForge(
    "linux-aarch64",
    "ruby-3.4.13-hfe717c7_1.conda",
    "eee02d3c7f0ccc793836e9a19cb338ad68d9a9621d37d0415b199f2b19ff5cce",
    14_192_312,
  ),
  condaForge(
    "linux-aarch64",
    "gmp-6.3.0-h4d6b352_3.conda",
    "ab165962a7316f269a7bde936aa442bf69f0fed97a497e63ec28f366b4999037",
    457_444,
  ),
  condaForge(
    "linux-aarch64",
    "yaml-0.2.7-h29ee22c_0.conda",
    "6160c3c25e9409077144a271ecf3143ee51d033e995312e3a35ec2df502509e9",
    88_216,
  ),
  condaForge(
    "linux-aarch64",
    "libxcrypt-4.5.2-h29ee22c_0.conda",
    "4d1bd0f2db3ebe2a618673e6137383171b28bba2cce37da81066f2023eae7dfe",
    143_137,
  ),
  libffi,
  libzlib,
  ncurses,
  readline,
  openssl,
];

export const ruby: EnvSpec = {
  id: "ruby",
  title: "Ruby",
  tagline: "Ruby 3.4 と標準ライブラリ。irb も使える",
  badge: { label: "Rb", hue: 15 },
  assets: conda,
  setup: [
    ...unpackConda(conda),
    'mkdir -p "$HOME/.local/bin"',
    'for tool in ruby irb; do ln -sf "$PREFIX/bin/$tool" "$HOME/.local/bin/$tool"; done',
  ],
  ready: `"$PREFIX/bin/ruby" -e 'require "yaml"; require "json"; require "openssl"; require "bigdecimal"; puts RUBY_VERSION'`,
};
