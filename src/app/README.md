# app

アプリ全体をつなぐ層。ここだけが core、runtime、ui、envs、lessons のすべてを知る

## 置くもの

- 画面 (`App.vue`) と、起動、環境のビルド、例の実行の順番待ち (`useLab.ts`)。開くと起動し、選んだ環境をビルドする
- Linux の中で行う作業の 1 つずつ (`steps.ts`)、計測と出力の記録 (`recorder.ts`)
- 使うエディタの実装の選択 (`editor.ts`)
- 選んだ例の環境の言語サーバを起動し、エディタにつなぐ (`useLanguageServer.ts`)
- 選んだ例の写し (`useDraft.ts`)。画面で書き換えたファイルとコマンドを持ち、実行に使う
- 環境と例の一覧と、例のファイルの読み込み (`catalog.ts`)。一覧は `envs/index.ts` と `lessons/index.ts` から受け取るだけ
- 環境のファイルの取得元 (`assets.ts`): `/mirror/<sha256>` を先に見て、なければ宣言の url

## 制約

- 道具や例ごとの処理を書かない。違いは `envs/` と `lessons/` の宣言に寄せる
- 特定の環境や例を import しない。一覧 (`envs/index.ts`、`lessons/index.ts`) だけを読む
