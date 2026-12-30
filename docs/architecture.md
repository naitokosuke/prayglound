# アーキテクチャ

アプリは道具を知らず、道具はすべてブラウザ内の Linux の中にある。環境と例はデータで宣言して一覧に登録し、画面とスクリプトはその一覧から選ぶ。TLA+ でも jq でも、別の言語や道具でも、足すときにアプリのコードは変わらない

## 層

| 場所           | 役割                                                                              | 依存してよい先        |
| -------------- | --------------------------------------------------------------------------------- | --------------------- |
| `src/core/`    | 接続口 `Environment`、環境の宣言 `EnvSpec`、例の宣言 `LessonSpec`、一覧 `Catalog` | なし                  |
| `src/runtime/` | `Environment` を unkernel で実装する                                              | `src/core/`、unkernel |
| `src/ui/`      | 学習アプリも Linux も知らない画面部品                                             | なし                  |
| `src/app/`     | 画面と runtime と教材をつなぐ                                                     | すべて                |
| `envs/`        | 環境の宣言と一覧 (データだけ)                                                     | `src/core/` の型      |
| `lessons/`     | 例の宣言、置くファイル、期待する結果、一覧                                        | `src/core/` の型      |

依存は一方向だけにする

## 境界の強制

| 制約                                                      | 仕組み                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------- |
| `src/core/` は DOM に依存しない                           | `tsconfig.core.json` (`lib` が `esnext` だけ) で型検査         |
| `src/core/` は Vue、Node.js、unkernel、他の層を使わない   | `vite.config.ts` の lint `overrides`                           |
| `src/runtime/` は画面を知らない                           | 同上                                                           |
| `src/ui/` は core、runtime、app、unkernel を使わない      | 同上                                                           |
| `src/app/` と `scripts/` は特定の環境や例を import しない | 同上 (一覧の `envs/index.ts` と `lessons/index.ts` だけを読む) |
| エディタのライブラリは `src/ui/editor/<lib>/` だけが使う  | 同上 (全体で禁止し、実装のディレクトリだけ外す)                |

どれも `vp run check` と pre-commit フックで実行される

## エディタ

画面は `src/ui/editor/editor.ts` の `CodeEditor` だけを通してエディタを使う。CodeMirror や Monaco の型はそこに出てこない

```text
src/ui/editor/editor.ts          CodeEditor、LanguageServerBinding (接続口)
src/ui/editor/codemirror/        CodeMirror 6 での実装。@codemirror/* を使うのはここだけ
src/ui/editor/contract.ts        どの実装でも通るべきテスト
src/ui/EditorPane.vue            ファイルのタブとエディタ。createEditor を受け取るだけ
src/app/editor.ts                どの実装を使うかを決める 1 行
```

- 別のライブラリに替えるときは `src/ui/editor/<lib>/` に `CodeEditor` を実装し、`editorContract` のテストを通してから `src/app/editor.ts` を替える
- 言語サーバとは JSON-RPC の文字列を運ぶ `MessageTransport` でつなぐ。Content-Length の枠付けやプロセスはエディタの外が受け持つ
- 言語サーバは環境の宣言 (`EnvSpec.languageServer`) にあり、`src/app/useLanguageServer.ts` が選んだ例のディレクトリでゲストの中に起動する。標準入出力の読み書きは `src/runtime/language-server.ts` が LSP 公式の vscode-jsonrpc で行う
- 診断は、サーバから届くもの (publishDiagnostics) と、問い合わせて受け取るもの (textDocument/diagnostic) の両方を出す。TypeScript 7 の言語サーバは問い合わせにだけ答える

## 一覧

```text
envs/<id>/env.ts ──► envs/index.ts ──┐
lessons/<id>/lesson.ts ► lessons/index.ts ─┼─► src/app/catalog.ts (画面の選択肢)
                                      ├─► scripts/fetch-assets.ts (環境のファイルを /mirror/ に置く)
                                      └─► scripts/smoke.ts (全部をビルドし、例を期待と突き合わせる)
```

- 一覧の整合 (id の重なり、例が登録されていない環境を指していないか、宣言の形) は `validateCatalog` が確かめ、テストと smoke が使う
- 例のファイルは画面では `import.meta.glob` で選んだときに読み、smoke ではディスクから読む

## 環境のビルド

```text
envs/<id>/env.ts (宣言: ファイルの url と sha256、ビルドのシェル)
  │ installScript() がシェルスクリプトにする (src/core/env-spec.ts)
  ▼
ゲストの /bin/sh で実行
  │ curl http://assets.prayglound.internal/<sha256>
  ▼
ホストの fetchRoutes (src/runtime/unkernel.ts) が assetSource に聞く
  │ ブラウザ: /mirror/<sha256> を見て、なければ宣言の url (CORS を許す取得元)
  │ Node: public/mirror/ を読む
  ▼
ゲストが sha256sum で確かめ、展開して $HOME/.local/share/prayglound/envs/<id> に置く
```

- ビルドは Linux の中のシェルで行う。ホスト側はファイルを渡すだけで、中身を知らない
- ビルド済みかは宣言の `ready` で確かめ、済んでいれば何もしない
- ブラウザでは変更を IndexedDB のデータディスクに残す。1 つのタブだけが書けるよう Web Locks で守る

## 例の実行

```text
lessons/<id>/lesson.ts (宣言: 使う環境、置くファイル、実行するコマンド、要約の正規表現、期待する値)
  │ 画面は選んだ例の写しを持ち、ファイルと run を書き換えられる (useDraft)
  │ 環境がまだなら先にビルドする
  ▼
写しのファイルをゲストの ~/lessons/<id>/ に置き、そこで run を実行する (lessonScript)
  │
  ▼
標準出力から要約を拾い (summarize)、期待と突き合わせる (checkExpect)
  画面は計測表に、smoke は終了コードに出す。書き換えたときは突き合わせない
```

## 画面

```text
TopBar      状態、共有リンク、テーマ
SidePanel   言語 (環境) と例の一覧。環境ごとのビルドの状態を出す
EditorCard  例の説明、ファイルのタブとエディタ、実行するコマンド
ResultCard  出力、端末、検査、ビルドログ、計測
```

- 言語の名前、説明 (`tagline`)、印 (`badge`) は環境の宣言から、例の説明 (`description`) は例の宣言から出す。画面は道具を知らない
- 「検査」は登録されたすべての例を元のファイルで実行し、`expect` と突き合わせる (`src/app/useChecks.ts`)。smoke と同じ確かめをブラウザの中で行う
- 選んだ環境と例は URL の `#/<環境>/<例>` に出す。書き換えたときの共有リンクは、ファイルとコマンドを deflate して後ろに足す (`src/app/share.ts`)

## 配信

```text
cf build (Vite と Cloudflare の Vite プラグイン)
  │ クライアントのビルド結果のうち 25 MiB を超えるファイルを分割する (deploy/split-plugin.ts)
  │   /distros/debian.erofs → .part000 から .part003、目録 /_large-files.json
  ▼
Workers: 静的アセットに有るパスはそのまま返す (_headers で COOP/COEP)
  │ 無いパスだけ Worker (deploy/worker.ts) に来る
  ▼
目録にあれば、Range を分割ファイルごとの範囲に分け、順につないで 206 で返す
```

unkernel はイメージを Range 要求で少しずつ読み、すべての応答に 206 と Content-Range を求める。Worker はこれを満たし、ETag にはファイル全体の sha256 を使う

## 次に入れるもの

1. カーネルを Worker で動かし、データディスクを OPFS にする (速い)。cross-origin isolated なら複数 CPU
2. 上海の例 (期待する結果の突き合わせは smoke と CI で行っている)
3. ゲストからパッケージの取得元に届く道 (Wisp プロキシか、取得元ごとの中継)。届けば Linux の中で `pip install` や `npm install` が使える
4. conda-forge にある他の言語 (R、PHP、Julia など) と、形式手法の 2 つ目の道具 (Quint か Alloy)
