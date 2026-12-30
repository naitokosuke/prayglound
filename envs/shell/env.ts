import type { EnvSpec } from "../../src/core/env-spec.ts";
import { bunRuntime, unpackBun } from "../bun/env.ts";
import { type NpmPackage, npmAsset, unpackNpm } from "../npm.ts";

/**
 * シェル (bash) の環境
 *
 * Debian に最初からある bash と、awk、sed、grep などの道具をそのまま使う
 *
 * エディタの警告と hover は bash-language-server が出す。警告の中身は ShellCheck (~/.local/bin/shellcheck)
 * bash-language-server は JavaScript なので Bun で動かす (bun の環境と同じ @oven/bun-linux-aarch64)
 * パッケージの並びは npm install --omit=dev bash-language-server@5.8.1 が作る node_modules と同じ
 * ShellCheck は公式の静的リンクのバイナリ (aarch64)。GitHub Releases は CORS を許さないので /mirror/ に置く
 */
const bashLanguageServer: readonly NpmPackage[] = [
  [
    "@mixmark-io/domino",
    "2.3.0",
    "77287efcb862c4ad5a7a03ebdbc2b3765783280f4db60466c36010d94abd3637",
    139_098,
  ],
  [
    "@nodelib/fs.scandir",
    "2.1.5",
    "a924bfa317c78e8bdbb0bd361522aba431fffe0878bf3699a8cb35a6e50cf94c",
    6586,
  ],
  [
    "@nodelib/fs.stat",
    "2.0.5",
    "d8f8533551f21aca87b3fc2d4bc2e2cc7ab221104902c07da3df20baaf52136b",
    4182,
  ],
  [
    "@nodelib/fs.walk",
    "1.2.8",
    "cbf9621f69b822ce97f71e842fea8e7bf9c7e986f01285689ede282092727d3d",
    7360,
  ],
  [
    "@one-ini/wasm",
    "0.2.1",
    "123125e661c374b8f9051a486eca726c88fe318478815168593f9c31bed8a85a",
    40_242,
  ],
  [
    "balanced-match",
    "4.0.4",
    "9025508d9125eee531bbc49ce3ae560183975ad595f058c378bd56af4152fb16",
    4199,
  ],
  [
    "bash-language-server",
    "5.8.1",
    "2ae910de8c50f4ec148222bdc580c121f2c621bdacc1225716218ca700f8ec79",
    390_314,
  ],
  [
    "brace-expansion",
    "5.1.4",
    "6f6cf999c98328b9da171ea8606e11b48bf59e0d46e8a3a86084fa4dfdf25e61",
    37_087,
  ],
  ["braces", "3.0.3", "1cd18e862c8640b4568b1425a7df4ee030ff201d45b2da8f9f222d2987494ffc", 13_972],
  [
    "commander",
    "14.0.3",
    "5849703c500e0f324eb01340d8bda1f9ec48fc37bb7be9712eb0dd52aad92f6c",
    53_293,
  ],
  [
    "editorconfig",
    "3.0.2",
    "f7df2a485de4c64d4ce676270fb9eff6d007ac2f865974a278e4e87b483e0cde",
    12_907,
  ],
  [
    "fast-glob",
    "3.3.3",
    "5571ed1750bd1e77a0e4b5fea6e9afb3f2eb390a9576358c9aaacd04d3f60de8",
    25_301,
  ],
  ["fastq", "1.20.5", "639803a2b1f8121cdddd55696e84f7aa30e1a118b450bdb29c5791199cb1bf33", 6399],
  ["fill-range", "7.1.1", "1a6c3a3446cb1d693cf6b62785e2f6d8f9596305aff474dd2b31b2d8d427593c", 5723],
  [
    "fuzzy-search",
    "3.2.1",
    "9e88cb4421f6052e38d0dc4bf384e3b6df2c5c36782a415c08c03a74096b64ae",
    127_918,
  ],
  [
    "glob-parent",
    "5.1.2",
    "9616afebd18b93592a79d48cce6a841604593ae90563f0ec5554a07b6952d6d5",
    4853,
  ],
  ["is-extglob", "2.1.1", "8c5d4286146ad62fc1096981700ce1c22a167708926fca01f9ca74f9bb50bc19", 2663],
  ["is-glob", "4.0.3", "3fe453fb193bb58f6f0505dfb1151230935380b5b55e1f9864261c2aafc1bec6", 4255],
  ["is-number", "7.0.0", "7b75c1057198cf97696909a9bee176c9c5e9bcb5b03bf3ecef2f484defadd51e", 3730],
  ["merge2", "1.4.1", "b8381291c9b3c859c5b58e75da8bdde64b424344054893c774c68c3c443d7881", 3409],
  [
    "micromatch",
    "4.0.8",
    "c78d05f20aff3bc95f024b19e53f72998cfc5f69c42b126c49dff8b1b271bc46",
    14_663,
  ],
  [
    "minimatch",
    "10.2.6",
    "5a3d2c8074a28229665727e47b8a1090941856a7962905efe05d20d3760355f8",
    117_068,
  ],
  [
    "picomatch",
    "2.3.2",
    "4c843ba015bec815ac52116162559ab7b4b4efbd3b86f7fcf38f3d770decace6",
    23_492,
  ],
  [
    "queue-microtask",
    "1.2.3",
    "ffaf0a20a201865e143aa27e57a83bf69a75547729a65cd3180bcba4f0f29ecd",
    3676,
  ],
  ["reusify", "1.1.0", "2460004412100eea8e96b98f14d3dfb4e22a6628654e5431d14f974c6201ca18", 4683],
  [
    "run-parallel",
    "1.2.0",
    "6ba231f5377e0b18ef7ab0c65ca895708e21f1abff5999b24629436b0ff77ac8",
    2813,
  ],
  ["semver", "7.8.6", "c6584c324e8b1e5d0403c6c16ee2b25dd61567c13f0449a58820350c21cd71bf", 33_566],
  [
    "to-regex-range",
    "5.0.1",
    "a63a255ec20a935c3a3334a6645f9245db36e2319ddf1eb6bc0eab2bfe5b42d7",
    7479,
  ],
  ["turndown", "7.2.4", "05f61bc3f0aeca5e5cd7f1b5492e26b9040bb00708cd41fb1b0f7b216e296fa0", 18_729],
  [
    "vscode-jsonrpc",
    "9.0.2",
    "146324fd6311a6b791f57d99906033778ea1d64cada1f5f71707df677e9f04dd",
    37_461,
  ],
  [
    "vscode-languageserver",
    "10.1.1",
    "df9ae342fa8ce417ad9484af94242a1bf33943ee8c668f9feaa4ad4460cf30be",
    34_238,
  ],
  [
    "vscode-languageserver-protocol",
    "3.18.3",
    "7ea23f403fcd2678d8c220b749d225e59c03a14cd9269ce947304b5179e1769f",
    64_408,
  ],
  [
    "vscode-languageserver-textdocument",
    "1.0.14",
    "7d060cfb6ecada7632b8f408bc2ed3dcae16713a0c99ca396cbe4fedbd91092b",
    8425,
  ],
  [
    "vscode-languageserver-types",
    "3.18.3",
    "8f61029dba7382ef8edeb75022f085daba1e456602aec84899279dc01a26c1cf",
    79_475,
  ],
  [
    "web-tree-sitter",
    "0.27.0",
    "266e839d9d7f89c84ba6ce089ffdec9599b0a668c010308f857baad0570a0d50",
    1_161_704,
  ],
  ["zod", "3.25.76", "9e1f1a05f0dd0c1dab64ee91ceb9bf55cd44d35368c70edda80a2fdc70a88377", 583_600],
];

const shellcheck = {
  name: "shellcheck-v0.12.0.linux.aarch64.tar.xz",
  url: "https://github.com/koalaman/shellcheck/releases/download/v0.12.0/shellcheck-v0.12.0.linux.aarch64.tar.xz",
  sha256: "ce1d8583a588c1065afc6808ee2d80746d463228323281e625300b3c5df35491",
  size: 1_474_756,
};

export const shell: EnvSpec = {
  id: "shell",
  title: "Bash",
  tagline: "bash、awk、sed、grep。ShellCheck の警告つき",
  badge: { label: "sh", hue: 140 },
  assets: [npmAsset(bunRuntime), shellcheck, ...bashLanguageServer.map((pkg) => npmAsset(pkg))],
  setup: [
    unpackBun,
    `tar -xJf "$ASSETS/${shellcheck.name}" --strip-components=1 -C bin shellcheck-v0.12.0/shellcheck`,
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/shellcheck" "$HOME/.local/bin/shellcheck"',
    ...unpackNpm(bashLanguageServer),
  ],
  ready:
    'bash --version && "$PREFIX/bin/bun" --version && "$PREFIX/bin/shellcheck" --version && test -f "$PREFIX/node_modules/bash-language-server/out/cli.js"',
  languageServer: {
    // ShellCheck は PATH から探される
    command:
      'PATH="$PREFIX/bin:$PATH" exec "$PREFIX/bin/bun" "$PREFIX/node_modules/bash-language-server/out/cli.js" start',
    languages: { ".sh": "shellscript", ".bash": "shellscript" },
  },
};
