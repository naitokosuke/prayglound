# prayglound

ブラウザの中で Linux を起動し、形式手法の道具を組み立てて動かす学習アプリ

アプリは道具を知らない。TLC も Java も、教材ごとの環境宣言 (`envs/`) に従ってブラウザ内の Linux ([unkernel](https://github.com/pithings/unkernel)) の中で組み立てる。同じ仕組みで Alloy や Quint も足せる

## いまできること

- ブラウザで Debian を起動し、端末を開く
- TLA+ の環境 (OpenJDK 25 と tla2tools.jar) を環境宣言から組み立てる。ファイルは sha256 で確かめる
- DieHard を TLC で検査し、各段階の時間を計測して表にする

## 動かし方

[Vite+](https://viteplus.dev/) の `vp` だけを入れれば動く。Node は `.node-version`、パッケージマネージャーは `package.json` の `devEngines` に従って `vp` が用意するので、Node や pnpm を別に入れて直接叩くことはしない

```sh
curl -fsSL https://vite.plus | bash   # vp を入れる (Windows は PowerShell で irm https://vite.plus/ps1 | iex)
```

```sh
vp install
vp run fetch-assets   # Debian のイメージ (78 MB) と環境のファイルを public/ に置く
vp dev
```

http://localhost:5173/ を開き、1 から 3 のボタンを順に押す。「計測結果をコピー」で結果を貼り付けられる

- 対応ブラウザは JSPI を持つもの (Chrome / Edge 137 以上、Firefox 153 以上、Safari 27 以上)
- 組み立てた環境は IndexedDB に残り、2 回目は取得を飛ばす。`?fresh=1` を付けると毎回まっさらから始める

ブラウザを使わずに同じ流れを確かめるには

```sh
vp run smoke          # Node の unkernel で起動、組み立て、TLC の検査まで行う
```

## 検査

```sh
vp run check        # 型検査、lint、整形、テスト (pre-commit でも動く)
vp build
```

## 配信

[Cloudflare Workers](https://developers.cloudflare.com/workers/) に [cf](https://developers.cloudflare.com/cf/) (Cloudflare の CLI) で配る。設定は `cloudflare.config.ts`

```sh
vp run fetch-assets
vp run deploy:check     # ビルドして、何も上げずに確かめる
vp exec cf auth login   # 初回だけ。ブラウザで Cloudflare にサインインする
vp run deploy           # ビルドして配る
```

`pnpm deploy` は pnpm に組み込みの別のコマンドなので、配信には必ず `vp run deploy` を使う

- Workers の静的アセットは 1 ファイル 25 MiB まで。それを超えるファイル (Debian のイメージ 78 MB、JDK 35 MB) はビルド時に 20 MiB ごとに分割し、`deploy/worker.ts` が元のパスで Range 要求に答える
- COOP/COEP は静的アセットには `public/_headers`、Worker の応答には `deploy/worker.ts` が付ける
- 配信先の確認: `SMOKE_BASE_URL=<配信先の URL> vp run smoke` で、イメージと環境のファイルを配信先から取って DieHard の検査まで通す

GitHub Actions も [setup-vp](https://github.com/voidzero-dev/setup-vp) で同じ `vp` を使う。`.github/workflows/deploy.yml` は PR ごとに dry-run を行い、main への push で配る。Secrets が未登録のあいだは配信の段を飛ばし、失敗にはしない

Cloudflare の API は GitHub Actions の OIDC に公式には対応していない (2026-12 時点、cf の CI の手引きも API トークンを使う)。そこで有効期限と権限を絞った API トークンを、main からしか読めない Environment に置く

1. Cloudflare の「My Profile > API Tokens」で、テンプレート「Edit Cloudflare Workers」から API トークンを作る。対象のアカウントを 1 つに絞り、有効期限 (TTL) を付ける
2. GitHub のリポジトリの「Settings > Environments」で `production` を作り、「Deployment branches and tags」を `main` だけにする
3. `production` の Environment secrets に `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` (Cloudflare のダッシュボードで確かめられるアカウント ID) を登録する
4. Actions の「Deploy」から main を選んで「Run workflow」を押すと、次の push を待たずに配れる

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
| `deploy/`      | 配信 (Cloudflare Workers)。アプリのコードを知らない        |

## 既知の制限

- カーネルはページのスレッドで動く (1 CPU)。Worker と OPFS、複数 CPU は次の段階で入れる
- ゲストが外と通信できるのは環境のファイル取得だけ。apt などを使うには Wisp プロキシの置き場所を決める必要がある
- tla2tools.jar の GitHub Releases は CORS を許さないので、配信元の `/mirror/` に置いている
