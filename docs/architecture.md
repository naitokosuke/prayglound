# アーキテクチャ

アプリは道具を知らず、道具はすべてブラウザ内の Linux の中にある。題材を TLA+ から別の形式手法に替えても、アプリのコードは変わらない

## 層

| 場所           | 役割                                      | 依存してよい先        |
| -------------- | ----------------------------------------- | --------------------- |
| `src/core/`    | 接続口 `Environment` と環境宣言 `EnvSpec` | なし                  |
| `src/runtime/` | `Environment` を unkernel で実装する      | `src/core/`、unkernel |
| `src/ui/`      | 学習アプリも Linux も知らない画面部品     | なし                  |
| `src/app/`     | 画面と runtime と教材を組み立てる         | すべて                |
| `envs/`        | 教材ごとの環境宣言 (データだけ)           | `src/core/` の型      |
| `lessons/`     | 教材の仕様と期待する検査結果              | なし                  |

依存は一方向だけにする

## 境界の強制

| 制約                                                    | 仕組み                                                 |
| ------------------------------------------------------- | ------------------------------------------------------ |
| `src/core/` は DOM に依存しない                         | `tsconfig.core.json` (`lib` が `esnext` だけ) で型検査 |
| `src/core/` は Vue、Node.js、unkernel、他の層を使わない | `vite.config.ts` の lint `overrides`                   |
| `src/runtime/` は画面を知らない                         | 同上                                                   |
| `src/ui/` は core、runtime、app、unkernel を使わない    | 同上                                                   |

どれも `vp run check` と pre-commit フックで実行される

## 環境の組み立て

```text
envs/tla-tlc/env.ts (宣言: ファイルの url と sha256、組み立てのシェル)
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

- 組み立ては Linux の中のシェルで行う。ホスト側はファイルを渡すだけで、中身を知らない
- 組み立て済みかは宣言の `ready` で確かめ、済んでいれば何もしない
- ブラウザでは変更を IndexedDB のデータディスクに残す。1 つのタブだけが書けるよう Web Locks で守る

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
2. CodeMirror と言語サーバ。言語サーバはゲストの中で動かし、`spawnPipes` でつなぐ
3. 上海の教材と、CI での期待結果の突き合わせ
4. 2 つ目の道具 (Quint か Alloy) で、言語に依存しないことを確かめる
