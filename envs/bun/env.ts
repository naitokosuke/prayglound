import type { EnvAsset, EnvSpec } from "../../src/core/env-spec.ts";
import { shellQuote } from "../../src/core/environment.ts";

/**
 * Bun の環境 (JavaScript と TypeScript)
 *
 * ビルドすると bun、bunx、tsc が使える (~/.local/bin)。型チェックは bun 自身が行う (bun --check、bun check)
 * Bun の公式 npm パッケージ (bun が linux-aarch64 向けに配る @oven/bun-linux-aarch64) を使う
 * registry.npmjs.org は CORS を許すのでブラウザが直接取れる。GitHub Releases は許さない
 * 型 (@types/bun と、それが使う bun-types、@types/node、undici-types) を ~/node_modules に置く
 * ~/lessons/<id>/ から親をたどって見つかる
 * sha256 は各パッケージを取り、registry の integrity (sha512) と照らしてから計った
 *
 * エディタの型エラーと hover は TypeScript 7 の言語サーバ (tsc --lsp --stdio) が出す
 * TypeScript 公式の npm パッケージ (@typescript/typescript-linux-arm64) にネイティブの tsc と lib の型が入っている
 * バージョンは bun --check の TypeScript (bun -p process.versions.typescript) に合わせる
 * ~/tsconfig.json に Bun の推奨設定 (https://bun.com/docs/typescript) を置く
 * これがないと言語サーバが Bun の型を読まない。bun --check も同じ設定を使い、渡したファイルだけを確かめる
 */
const npm = (name: string, file: string, sha256: string, size: number): EnvAsset => ({
  name: file,
  url: `https://registry.npmjs.org/${name}/-/${file}`,
  sha256,
  size,
});

const bun = npm(
  "@oven/bun-linux-aarch64",
  "bun-linux-aarch64-1.4.5.tgz",
  "c3cd56594c9d5d025df87f77c68ad4699a49b52551f0f3232be6f727533fe08c",
  52_595_012,
);

/** node_modules に置く型のパッケージ。[パッケージ名, アセット] */
const types: readonly (readonly [string, EnvAsset])[] = [
  [
    "@types/bun",
    npm(
      "@types/bun",
      "bun-1.4.5.tgz",
      "e5c3d4a1ea619a1aed9abc0383dccea0371e7c74185f626c6f5daae4d6a285a3",
      1709,
    ),
  ],
  [
    "bun-types",
    npm(
      "bun-types",
      "bun-types-1.4.5.tgz",
      "26df16425b20174f86660fe3c435f58214de00ff970f522079c58285fb44058f",
      1_432_396,
    ),
  ],
  [
    "@types/node",
    npm(
      "@types/node",
      "node-26.6.12.tgz",
      "6f95258fb2191ed1bd8b5c4e5408e90493e21d33458e14223328612bb2dd7cc2",
      480_435,
    ),
  ],
  [
    "undici-types",
    npm(
      "undici-types",
      "undici-types-8.9.0.tgz",
      "3a587851ccbf1021b20eac8a38eb819d7e2a1ab77aa477cb24cae5473a3e78c6",
      29_764,
    ),
  ],
];

const typescript = npm(
  "@typescript/typescript-linux-arm64",
  "typescript-linux-arm64-7.0.2.tgz",
  "c83d931ac9dd7549cde6e71246aa9d6a9812843023df3e277fe3b5dcf41dd0ea",
  8_900_516,
);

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
  title: "Bun 1.4 (JavaScript、TypeScript)",
  assets: [bun, typescript, ...types.map(([, asset]) => asset)],
  setup: [
    `mkdir -p bin && tar -xzf "$ASSETS/${bun.name}" --strip-components=2 -C bin package/bin/bun`,
    ...types.map(
      ([name, asset]) =>
        `mkdir -p node_modules/${name} && tar -xzf "$ASSETS/${asset.name}" --strip-components=1 -C node_modules/${name}`,
    ),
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
