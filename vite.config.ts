import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "@vizejs/vite-plugin/vite-plus";
import { splitLargeFiles } from "./deploy/split-plugin.ts";
import { chunkBudget } from "./tooling/chunk-budget.ts";

// content mappers は tsconfig.tsrs.json に分離している (Oxlint の type aware lint が読めないため)
// tsconfig.core.json は lib から DOM を外し、src/core が DOM に依存していないことを検査する
const typecheck = [
  "tsrs --fast --runExternalCode --noEmit -p tsconfig.tsrs.json",
  "tsrs --fast --noEmit -p tsconfig.core.json",
].join(" && ");

// unkernel を複数 CPU で動かすには cross-origin isolated なページが要る
// 本番の配信では public/_headers (静的アセット) と deploy/worker.ts (分割したファイル) が同じヘッダを付ける
const isolation = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

// エディタの外部ライブラリは src/ui/editor/<lib>/ だけが使い、ほかは CodeEditor (src/ui/editor/editor.ts) を通す
// Monaco などに差し替えるとき、触るのはその実装のディレクトリと src/app/editor.ts の 1 行だけにする
const editorLibs = {
  group: ["@codemirror/*", "@lezer/*", "codemirror", "monaco-editor", "monaco-editor/*"],
  message:
    "エディタのライブラリは src/ui/editor/<lib>/ の中だけで使う。ほかは src/ui/editor/editor.ts の CodeEditor を通す。",
};

const restrict = (...patterns: { group: string[]; message: string }[]) => {
  const rule: ["error", { patterns: { group: string[]; message: string }[] }] = [
    "error",
    { patterns },
  ];
  return { "no-restricted-imports": rule };
};

const layer = (group: string[], message: string) => restrict({ group, message }, editorLibs);

const uiLayer = {
  group: ["unkernel", "unkernel/*", "**/core/**", "**/runtime/**", "**/app/**"],
  message: "src/ui は学習アプリも Linux も知らない汎用部品にする。",
};

// unkernel の dist/_chunks/core.mjs は圧縮後も約 610 kB ある 1 つのモジュールで、Rolldown でも分けられない
// 起動するときに初めて読み込むので、最初の描画は待たせない (src/app/useLab.ts)
const exempt = [
  {
    module: /\/unkernel\/dist\/_chunks\/core\.mjs$/u,
    reason: "unkernel 本体の 1 モジュール。分けられず、起動時に dynamic import する",
  },
];

export default defineConfig({
  // Cloudflare Workers に配る (cloudflare.config.ts)。25 MiB を超えるファイルは分割して Worker が配る
  // チャンクの大きさは chunkBudget が見るので、Vite 自身の警告は切る
  plugins: [cloudflare(), splitLargeFiles(), chunkBudget(exempt)],
  build: { chunkSizeWarningLimit: Number.POSITIVE_INFINITY },
  server: { headers: isolation },
  preview: { headers: isolation },
  worker: { format: "es" },
  // 事前バンドルされると unkernel.wasm が隣に来ず、カーネルを読めない (unkernel の README)
  optimizeDeps: { exclude: ["unkernel"] },
  fmt: {},
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import", "promise"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    categories: {
      correctness: "error",
      suspicious: "error",
      perf: "error",
      pedantic: "error",
    },
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      eqeqeq: "error",
      curly: "error",
      "no-var": "error",
      "prefer-const": "error",
      "no-param-reassign": "error",
      "import/no-cycle": "error",
      "import/no-duplicates": "error",
      "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
      "typescript/no-explicit-any": "error",
      "typescript/no-non-null-assertion": "error",
      "typescript/consistent-type-imports": "error",

      // type aware
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/await-thenable": "error",
      "typescript/switch-exhaustiveness-check": "error",
      "typescript/no-unnecessary-condition": "error",
      "typescript/no-unnecessary-type-assertion": "error",
      "typescript/strict-boolean-expressions": "error",
      "typescript/prefer-nullish-coalescing": "error",
      "typescript/prefer-readonly": "error",
      // Uint8Array や Request、ReadableStream などの組み込み型は readonly にできないので切る
      "typescript/prefer-readonly-parameter-types": "off",

      ...restrict(editorLibs),
    },
    // 層の境界 (docs/architecture.md を参照)
    overrides: [
      {
        files: ["src/core/**"],
        rules: layer(
          [
            "vue",
            "vue/*",
            "@vue/*",
            "node:*",
            "unkernel",
            "unkernel/*",
            "**/runtime/**",
            "**/ui/**",
            "**/app/**",
          ],
          "src/core は Vue、Node.js、unkernel、他の層に依存しない。",
        ),
      },
      {
        files: ["src/runtime/**"],
        rules: layer(
          ["vue", "vue/*", "@vue/*", "**/ui/**", "**/app/**"],
          "src/runtime は画面を知らない。core の接続口を unkernel で実装するだけにする。",
        ),
      },
      {
        files: ["deploy/**"],
        rules: layer(
          ["vue", "vue/*", "@vue/*", "unkernel", "unkernel/*", "**/src/**"],
          "deploy は配信だけを受け持ち、アプリのコードを知らない。",
        ),
      },
      {
        files: ["src/app/**", "scripts/**"],
        rules: layer(
          ["**/envs/*/**", "**/lessons/*/**"],
          "環境と例は一覧 (envs/index.ts、lessons/index.ts) から受け取る。特定の道具や例を直に読まない。",
        ),
      },
      {
        // 環境と例の一覧は、道具や例を足すたびに import が 1 つずつ増える
        files: ["envs/index.ts", "lessons/index.ts"],
        rules: { "import/max-dependencies": "off" },
      },
      {
        files: ["src/ui/**"],
        rules: restrict(uiLayer, editorLibs),
      },
      {
        files: ["src/ui/editor/codemirror/**"],
        rules: restrict(uiLayer),
      },
    ],
    options: { typeAware: true, denyWarnings: true },
  },
  // コミット時はステージ分に限らず全ファイルを整形する (関数形式だとファイル名が渡されない)
  staged: { "*": () => "vp run fmt" },
  run: {
    tasks: {
      typecheck: { command: typecheck, cache: false },
      check: {
        command: `${typecheck} && vize-vp-task lint && vize-vp-task fmt:check && vp test run`,
        cache: false,
      },
    },
  },
}).withVue({
  compiler: { vapor: true },
  linter: {
    preset: "opinionated",
    typeAware: true,
    strictReactivity: true,
    crossFile: true,
    reportUnusedDisableDirectives: true,
    maxWarnings: 0,
    categories: {
      correctness: "error",
      suspicious: "error",
      style: "error",
      perf: "error",
      a11y: "error",
      security: "error",
    },
  },
});
