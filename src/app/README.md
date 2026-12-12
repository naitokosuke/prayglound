# app

学習アプリの組み立て。ここだけが core、runtime、ui、envs、lessons のすべてを知る

## 置くもの

- 画面 (`App.vue`) と、起動、環境の組み立て、検査の流れ (`useLab.ts`)
- 環境のファイルの取得元 (`assets.ts`): `/mirror/<sha256>` を先に見て、なければ宣言の url

## 制約

- 道具ごとの処理を書かない。道具の違いは `envs/` の宣言に寄せる
