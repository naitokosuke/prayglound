# prayglound

ブラウザの中で Linux を起動し、好きな道具を組み立てて動かす playground

アプリは道具を知らない。どの道具も環境の宣言 (`envs/`) に従ってブラウザ内の Linux ([unkernel](https://github.com/pithings/unkernel)) の中で組み立て、例 (`lessons/`) も宣言から動かす。道具や例を足すときにアプリのコードは変えない

## いまできること

- ブラウザで Debian を起動し、端末を開く
- 登録された環境から 1 つを選んで組み立てる。ファイルは sha256 で確かめる。組み立てた道具は端末からも使える
  - TLA+ と TLC (OpenJDK 25 と tla2tools.jar)
  - jq (公式の静的バイナリ)
- 環境ごとの例を選んで実行し、出力の要約と各段階の時間を表にする
  - DieHard を TLC で検査する
  - jq で JSON を絞り込む

## 道具と例を足す

1. `envs/<id>/env.ts` に環境を宣言する (`EnvSpec`: 取るファイルの url と sha256、組み立てのシェル、組み立て済みかを確かめるコマンド)
2. `envs/index.ts` の一覧に加える
3. 例を付けるなら `lessons/<id>/lesson.ts` に宣言し (`LessonSpec`: 使う環境、置くファイル、実行するコマンド、出力から拾う要約と期待する値)、ファイルを同じディレクトリに置いて `lessons/index.ts` に加える

画面の選択肢、`fetch-assets`、`smoke` はこの一覧だけを見るので、ほかに変えるところはない。`jq` の環境と例がその最小の見本になっている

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

http://localhost:5173/ を開き、Linux を起動してから環境を選んで組み立て、例を選んで実行する (環境がまだなら実行の前に組み立てる)。「計測結果をコピー」で結果を貼り付けられる

- 対応ブラウザは JSPI を持つもの (Chrome / Edge 137 以上、Firefox 153 以上、Safari 27 以上)
- 組み立てた環境は IndexedDB に残り、2 回目は取得を飛ばす。`?fresh=1` を付けると毎回まっさらから始める

ブラウザを使わずに同じ流れを確かめるには

```sh
vp run smoke          # Node の unkernel で起動し、すべての環境を組み立て、すべての例を期待と突き合わせる
node scripts/smoke.ts jq-basics   # 環境か例の id を渡すと、それだけを確かめる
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
- 配信先の確認: `SMOKE_BASE_URL=<配信先の URL> vp run smoke` で、イメージと環境のファイルを配信先から取って、すべての例まで通す
  - 配信先を Access で守っているときは、`CF_ACCESS_CLIENT_ID` と `CF_ACCESS_CLIENT_SECRET` に service token を渡す (次の「Cloudflare Access で守る」)

GitHub Actions も [setup-vp](https://github.com/voidzero-dev/setup-vp) で同じ `vp` を使う。`.github/workflows/deploy.yml` は PR ごとに dry-run を行い、main への push で配る。Secrets が未登録のあいだは配信の段を飛ばし、失敗にはしない

Cloudflare の API は GitHub Actions の OIDC に公式には対応していない (2026-12 時点、cf の CI の手引きも API トークンを使う)。そこで有効期限と権限を絞った API トークンを、main からしか読めない Environment に置く

1. Cloudflare の「My Profile > API Tokens」で、テンプレート「Edit Cloudflare Workers」から API トークンを作る。対象のアカウントを 1 つに絞り、有効期限 (TTL) を付ける
2. GitHub のリポジトリの「Settings > Environments」で `production` を作り、「Deployment branches and tags」を `main` だけにする
3. `production` の Environment secrets に `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` (Cloudflare のダッシュボードで確かめられるアカウント ID) を登録する
4. Actions の「Deploy」から main を選んで「Run workflow」を押すと、次の push を待たずに配れる

### Cloudflare Access で守る

配信先は [Cloudflare Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) で、GitHub でサインインした本人だけが開けるようにする。Access の設定は `cloudflare.config.ts` では書けないので、ダッシュボードで行う。公開リポジトリなので、通すメールアドレスはここに書かない

- Access は Worker の前で止めるので、通らなかった要求は Worker にも静的アセットにも届かない
- Access のポリシーは GitHub のユーザー名では書けない。GitHub がサインイン時に返すメールアドレスを「Emails」で通し、「Login Methods」で GitHub を必須にする。GitHub では確認済みのメールアドレスは 1 つのアカウントにしか付かないので、実質そのアカウントだけになる。GitHub 側でそのアドレスを外すと入れなくなるので、そのときはポリシーも直す
- サインインの cookie (`CF_Authorization`) は同じ origin の要求すべてに付くので、Range 要求、Web Worker からの取得、COOP/COEP はそのまま動く
- セッションが切れたまま使い続けると、イメージの取得がサインインへ回されて失敗する。ページを読み直せばサインインし直せる

1. Cloudflare の「Zero Trust」を有効にする (Free プランは 50 人まで無料)。チーム名は「Zero Trust > Settings」で確かめる
2. GitHub の「Settings > Developer settings > OAuth Apps > New OAuth App」で OAuth App を作る。Homepage URL は `https://<チーム名>.cloudflareaccess.com`、Authorization callback URL は `https://<チーム名>.cloudflareaccess.com/cdn-cgi/access/callback`。Client ID を控え、client secret を作る
3. 「Zero Trust > Integrations > Identity providers」で GitHub を追加し、Client ID と client secret を入れる。保存して GitHub で Authorize し、「Test」で GitHub が返すメールアドレスを確かめる
4. 「Workers & Pages > prayglound > Settings > Domains & Routes」で、workers.dev の「Enable Cloudflare Access」を押す。Preview URLs も使うなら同じく有効にする
5. 「Zero Trust > Access」で、できたポリシー (`prayglound - Production`、Preview URLs は `Cloudflare Workers Preview URLs`) を次の形に直す。アプリケーションの Login methods も GitHub だけにする
   - Action: Allow
   - Include: Emails に手順 3 で確かめたアドレス
   - Require: Login Methods に GitHub
6. smoke 用の service token を「Zero Trust > Access > Service credentials > Service Tokens」で作る (期限を付ける)。アプリケーションに Action が Service Auth、Include が Service Token (この token) のポリシーを足す。Client ID と secret は作ったときにしか表示されないので、パスワードマネージャに置く
7. 確かめる。プライベートウィンドウで開くと GitHub のサインインに回り、別の GitHub アカウントでは入れない。`curl -sI https://prayglound.<サブドメイン>.workers.dev/` は cloudflareaccess.com への 302 を返す。`CF_ACCESS_CLIENT_ID=... CF_ACCESS_CLIENT_SECRET=... SMOKE_BASE_URL=https://prayglound.<サブドメイン>.workers.dev vp run smoke` は DieHard の検査まで通る

## 構成

[docs/architecture.md](docs/architecture.md) を参照

| 場所           | 役割                                                               |
| -------------- | ------------------------------------------------------------------ |
| `src/core/`    | Linux への接続口と、環境と例の宣言の型。Vue も unkernel も知らない |
| `src/runtime/` | 接続口を unkernel で実装する                                       |
| `src/ui/`      | 学習アプリを知らない画面部品 (端末など)                            |
| `src/app/`     | 組み立て。ここだけが全部を知る                                     |
| `envs/`        | 道具の環境の宣言と、その一覧 (`envs/index.ts`)                     |
| `lessons/`     | 例の宣言とファイル、その一覧 (`lessons/index.ts`)                  |
| `deploy/`      | 配信 (Cloudflare Workers)。アプリのコードを知らない                |

## 既知の制限

- カーネルはページのスレッドで動く (1 CPU)。Worker と OPFS、複数 CPU は次の段階で入れる
- ゲストが外と通信できるのは環境のファイル取得だけ。apt などを使うには Wisp プロキシの置き場所を決める必要がある
- GitHub Releases (tla2tools.jar、jq) は CORS を許さないので、配信元の `/mirror/` に置いている
- ゲストは aarch64 なので、環境のバイナリは aarch64 のものを選ぶ
