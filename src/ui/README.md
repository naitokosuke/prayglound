# ui

学習アプリも Linux も知らない画面部品

## 置くもの

- 端末 (`TerminalView`)。`write` と `onOutput` を持つものなら何にでもつなげる

## 制約

- `src/core/`、`src/runtime/`、`src/app/`、unkernel を import しない (lint が error にする)
- 別のアプリにそのまま持ち出せる状態を保つ
