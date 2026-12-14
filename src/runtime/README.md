# runtime

`src/core/` の `Environment` を unkernel で実装する

## 置くもの

- 起動 (`bootUnkernel`)、ゲストからのファイル要求への応答、データディスクのタブ間の取り合い
- unkernel の ReadableStream を core の購読型に変える `fanout`
- パイプにつないだ言語サーバと JSON-RPC をやりとりする `languageServerPort` (`language-server.ts`)。vscode-jsonrpc の実行環境ごとの入口は呼び出し側が渡す

## 制約

- 画面 (Vue、`src/ui/`、`src/app/`) を import しない
- ブラウザと Node の両方で動く書き方にする (`scripts/smoke.ts` が Node で同じコードを動かす)
