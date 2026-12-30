# ui

学習アプリも Linux も知らない画面部品

## 置くもの

- 端末 (`TerminalView`)。`write` と `onOutput` を持つものなら何にでもつなげる
- ファイルの編集 (`EditorPane`)。名前と中身の並びと `createEditor` を受け取り、タブで切り替えて書き換えを `edit` で返す。⌘/Ctrl+Enter で `run`
- エディタの接続口 (`editor/editor.ts`) と実装 (`editor/<lib>/`)。どの実装でも `editor/contract.ts` のテストが通る
- タブの並び (`TabList`)、実行ごとの出力 (`RunOutput`)
- 左右に分けて境目を動かせる枠 (`SplitView`)、進み具合の一覧 (`StepList`)
- アイコン (`AppIcon`、パスは `icons.ts`)、色相で塗り分ける小さな印 (`HueBadge`)

## 制約

- `src/core/`、`src/runtime/`、`src/app/`、unkernel を import しない (lint が error にする)
- エディタのライブラリ (`@codemirror/*` など) は `editor/<lib>/` の中だけで import する (lint が error にする)
- 色は `src/style.css` の CSS 変数だけを使い、明るい画面と暗い画面の両方で読めるようにする (変数は `light-dark()` で両方の値を持つ)
- 別のアプリにそのまま持ち出せる状態を保つ
