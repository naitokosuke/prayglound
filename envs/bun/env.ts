import type { EnvSpec } from "../../src/core/env-spec.ts";
import { shellQuote } from "../../src/core/environment.ts";
import { type NpmPackage, npmAsset, unpackNpm } from "../npm.ts";

/**
 * Bun の環境 (JavaScript と TypeScript)
 *
 * ビルドすると bun、bunx、tsc が使える (~/.local/bin)。型チェックは bun 自身が行う (bun --check、bun check)
 * Bun の公式 npm パッケージ (bun が linux-aarch64 向けに配る @oven/bun-linux-aarch64) を使う
 * registry.npmjs.org は CORS を許すのでブラウザが直接取れる。GitHub Releases は許さない
 * 型 (@types/bun と、それが使う bun-types、@types/node、undici-types) を ~/node_modules に置く
 * ~/lessons/<id>/ から親をたどって見つかる
 *
 * エディタの型エラーと hover は TypeScript 7 の言語サーバ (tsc --lsp --stdio) が出す
 * TypeScript 公式の npm パッケージ (@typescript/typescript-linux-arm64) にネイティブの tsc と lib の型が入っている
 * バージョンは bun --check の TypeScript (bun -p process.versions.typescript) に合わせる
 * ~/tsconfig.json に Bun の推奨設定 (https://bun.com/docs/typescript) を置く
 * これがないと言語サーバが Bun の型を読まない。bun --check も同じ設定を使い、渡したファイルだけを確かめる
 */
/** Bun 本体。言語サーバを JavaScript で動かすほかの環境も使う */
export const bunRuntime: NpmPackage = [
  "@oven/bun-linux-aarch64",
  "1.4.5",
  "c3cd56594c9d5d025df87f77c68ad4699a49b52551f0f3232be6f727533fe08c",
  52_595_012,
];

/** bun を $PREFIX/bin に置く setup の行 */
const sharedBun = `$HOME/.local/share/prayglound/shared/bun-${bunRuntime[1]}`;

export const unpackBun = [
  `mkdir -p bin "${sharedBun}"`,
  `{ "${sharedBun}/bun" --version >/dev/null 2>&1 || tar -xzf "$ASSETS/${npmAsset(bunRuntime).name}" --strip-components=2 -C "${sharedBun}" package/bin/bun; }`,
  `ln -f "${sharedBun}/bun" bin/bun`,
].join(" && ");

/** node_modules に置く型のパッケージ */
const types: readonly NpmPackage[] = [
  ["@types/bun", "1.4.5", "e5c3d4a1ea619a1aed9abc0383dccea0371e7c74185f626c6f5daae4d6a285a3", 1709],
  [
    "bun-types",
    "1.4.5",
    "26df16425b20174f86660fe3c435f58214de00ff970f522079c58285fb44058f",
    1_432_396,
  ],
  [
    "@types/node",
    "26.6.12",
    "6f95258fb2191ed1bd8b5c4e5408e90493e21d33458e14223328612bb2dd7cc2",
    480_435,
  ],
  [
    "undici-types",
    "8.9.0",
    "3a587851ccbf1021b20eac8a38eb819d7e2a1ab77aa477cb24cae5473a3e78c6",
    29_764,
  ],
];

const typescript = npmAsset([
  "@typescript/typescript-linux-arm64",
  "7.0.2",
  "c83d931ac9dd7549cde6e71246aa9d6a9812843023df3e277fe3b5dcf41dd0ea",
  8_900_516,
]);

/** Bun の推奨設定。~/lessons/<id>/ から親をたどって見つかる */
const tsconfig = {
  compilerOptions: {
    lib: ["ESNext"],
    target: "ESNext",
    module: "Preserve",
    moduleDetection: "force",
    jsx: "react-jsx",
    allowJs: true,
    types: ["bun"],
    moduleResolution: "bundler",
    allowImportingTsExtensions: true,
    verbatimModuleSyntax: true,
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    noFallthroughCasesInSwitch: true,
    noUncheckedIndexedAccess: true,
    noImplicitOverride: true,
    noUnusedLocals: false,
    noUnusedParameters: false,
    noPropertyAccessFromIndexSignature: false,
  },
  // 道具とキャッシュの中は確かめない
  exclude: [".local", ".cache", "node_modules"],
};

export const bunEnv: EnvSpec = {
  id: "bun",
  title: "TypeScript",
  tagline: "Bun 1.4 で動かす TypeScript と JavaScript。型エラーつき",
  badge: { label: "TS", hue: 255 },
  assets: [npmAsset(bunRuntime), typescript, ...types.map((pkg) => npmAsset(pkg))],
  setup: [
    unpackBun,
    ...unpackNpm(types),
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/bun" "$HOME/.local/bin/bun" && ln -sf "$PREFIX/bin/bun" "$HOME/.local/bin/bunx"',
    'ln -sfn "$PREFIX/node_modules" "$HOME/node_modules"',
    `mkdir -p typescript && tar -xzf "$ASSETS/${typescript.name}" --strip-components=1 -C typescript`,
    'ln -sf "$PREFIX/typescript/lib/tsc" "$HOME/.local/bin/tsc"',
    `printf '%s\\n' ${shellQuote(JSON.stringify(tsconfig, undefined, 2))} > "$HOME/tsconfig.json"`,
  ],
  ready:
    '"$PREFIX/bin/bun" --version && "$PREFIX/typescript/lib/tsc" --version && test -f "$HOME/tsconfig.json"',
  languageServer: {
    command: 'exec "$PREFIX/typescript/lib/tsc" --lsp --stdio',
    languages: {
      ".ts": "typescript",
      ".mts": "typescript",
      ".cts": "typescript",
      ".tsx": "typescriptreact",
      ".js": "javascript",
      ".mjs": "javascript",
      ".cjs": "javascript",
      ".jsx": "javascriptreact",
    },
  },
};
