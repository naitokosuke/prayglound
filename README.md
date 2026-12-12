# prayglound

ブラウザの中で Linux を起動し、形式手法の道具を組み立てて動かす学習アプリ

アプリは道具を知らない。TLC も Java も、教材ごとの環境宣言 (`envs/`) に従ってブラウザ内の Linux ([unkernel](https://github.com/pithings/unkernel)) の中で組み立てる。同じ仕組みで Alloy や Quint も足せる

## いまできること

- ブラウザで Debian を起動し、端末を開く
- TLA+ の環境 (OpenJDK 25 と tla2tools.jar) を環境宣言から組み立てる。ファイルは sha256 で確かめる
- DieHard を TLC で検査し、各段階の時間を計測して表にする

## 動かし方

Node 24.20 以上と pnpm 12 が要る

```sh
pnpm install
pnpm fetch-assets   # Debian のイメージ (78 MB) と環境のファイルを public/ に置く
pnpm dev
```

http://localhost:5173/ を開き、1 から 3 のボタンを順に押す。「計測結果をコピー」で結果を貼り付けられる

- 対応ブラウザは JSPI を持つもの (Chrome / Edge 137 以上、Firefox 153 以上、Safari 27 以上)
- 組み立てた環境は IndexedDB に残り、2 回目は取得を飛ばす。`?fresh=1` を付けると毎回まっさらから始める

ブラウザを使わずに同じ流れを確かめるには

```sh
pnpm smoke          # Node の unkernel で起動、組み立て、TLC の検査まで行う
```

## 検査

```sh
vp run check        # 型検査、lint、整形、テスト (pre-commit でも動く)
vp build
```

## 構成

[docs/architecture.md](docs/architecture.md) を参照

| 場所           | 役割                                                       |
| -------------- | ---------------------------------------------------------- |
| `src/core/`    | Linux への接続口と環境宣言の型。Vue も unkernel も知らない |
| `src/runtime/` | 接続口を unkernel で実装する                               |
| `src/ui/`      | 学習アプリを知らない画面部品 (端末など)                    |
| `src/app/`     | 組み立て。ここだけが全部を知る                             |
| `envs/`        | 教材ごとの環境宣言                                         |
| `lessons/`     | 教材の仕様                                                 |

## 既知の制限

- カーネルはページのスレッドで動く (1 CPU)。Worker と OPFS、複数 CPU は次の段階で入れる
- ゲストが外と通信できるのは環境のファイル取得だけ。apt などを使うには Wisp プロキシの置き場所を決める必要がある
- tla2tools.jar の GitHub Releases は CORS を許さないので、配信元の `/mirror/` に置いている
- Debian のイメージは 78 MB あり、Cloudflare Pages の 1 ファイル 25 MiB の上限を超える。本番の置き場所は未定
