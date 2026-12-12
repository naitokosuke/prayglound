# deploy

Cloudflare Workers での配信

## 置くもの

- `worker.ts`: 分割した大きなファイルを Range 要求に合わせてつなぎ直して返す Worker
- `split-plugin.ts`: ビルド結果の 25 MiB を超えるファイルを分割し、目録を書く Vite プラグイン
- `large-files.ts`: 両者が共有する計算 (Range の読み取り、分割ファイルへの割り当て)

## 制約

- アプリのコード (`src/`)、Vue、unkernel を import しない (lint が error にする)
- 配る中身を知らない。どのファイルを分けるかは大きさだけで決める
