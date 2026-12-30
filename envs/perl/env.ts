import type { EnvSpec } from "../../src/core/env-spec.ts";
import { bunRuntime, unpackBun } from "../bun/env.ts";
import { type NpmPackage, npmAsset, unpackNpm } from "../npm.ts";

/**
 * Perl の環境
 *
 * Debian に最初からある perl (5.40) をそのまま使う
 *
 * エディタの文法エラーは Perl Navigator が perl -c で見つける
 * Perl Navigator は JavaScript なので Bun で動かす (bun の環境と同じ @oven/bun-linux-aarch64)
 * パッケージの並びは npm install --omit=dev perlnavigator-server@0.8.20 が作る node_modules と同じ
 * Debian のイメージにある perl は perl-base だけで、B や Data::Dumper などの標準モジュールがない
 * Perl Navigator は変数や関数の一覧をそれらのモジュールで作るので、hover と定義へ移動は出ない
 */
const perlNavigator: readonly NpmPackage[] = [
  ["lru-cache", "6.0.0", "5ce40deb031cf6968f3832502a68f8d26be09764dc4f8fc07957a2fd7e8cdf5e", 5788],
  ["nanoid", "3.3.20", "5ae134779aa22c2c04b691d361bc1f3c004c354e81c7ee166ea1c6e848eedc4f", 5721],
  [
    "perlnavigator-server",
    "0.8.20",
    "2e50dead7e169f865902ef6e447761705f9ef07b89df0bc5b754ff3d484112db",
    121_828,
  ],
  [
    "vscode-jsonrpc",
    "6.0.0",
    "5146893b913d8cf691887da0896c5846bae46934e5db445b4df7e39698303b3c",
    32_672,
  ],
  [
    "vscode-languageserver",
    "7.0.0",
    "37e52f38921dda1a2cf58ccd1a162cd8caf8cced4beb33668b474b3a88137789",
    26_169,
  ],
  [
    "vscode-languageserver-protocol",
    "3.16.0",
    "6e1d9395136d190427afa68087926963c1b0bcd14f3ee7081d89c239b690a3a5",
    43_285,
  ],
  [
    "vscode-languageserver-textdocument",
    "1.0.16",
    "3d00e3f62041ffb10b220a14b057116a9812ee41e04cc7eef12a78ca46302599",
    8576,
  ],
  [
    "vscode-languageserver-types",
    "3.16.0",
    "eb934ea5eda6fd6b5d21ae8706922be1179501c30350260e07998e76c6946a2c",
    57_019,
  ],
  [
    "vscode-oniguruma",
    "2.0.1",
    "3b42911fd9609f2cc3b9c6dd52236b3da73780e633aa7dc381267006b7e7da21",
    163_994,
  ],
  [
    "vscode-textmate",
    "9.4.1",
    "af75054e838d6157ee7b51a5318ffe3f0247bdde5e5c52db51571e4984c53e75",
    335_433,
  ],
  [
    "vscode-uri",
    "1.0.8",
    "51ddb52af3dbf6d0996206025ba8b935cd8bf09bee3ec2cdf375338ec270ec32",
    10_868,
  ],
  ["yallist", "4.0.0", "a80c78aa276536615891ef66efbc17d3bd07c8cb14e3bd5298eed3006bfa4d49", 4494],
];

export const perl: EnvSpec = {
  id: "perl",
  title: "Perl",
  tagline: "Perl 5.40。Perl Navigator の文法チェックつき",
  badge: { label: "pl", hue: 285 },
  assets: [npmAsset(bunRuntime), ...perlNavigator.map((pkg) => npmAsset(pkg))],
  setup: [unpackBun, ...unpackNpm(perlNavigator)],
  ready:
    'perl -v && "$PREFIX/bin/bun" --version && test -f "$PREFIX/node_modules/perlnavigator-server/out/server.js"',
  languageServer: {
    command:
      'exec "$PREFIX/bin/bun" "$PREFIX/node_modules/perlnavigator-server/out/server.js" --stdio',
    languages: { ".pl": "perl", ".pm": "perl", ".t": "perl" },
  },
};
