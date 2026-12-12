# core

Linux への接続口と、教材ごとの環境宣言

## 置くもの

- `Environment`: exec、端末、パイプでつないだプロセス
- `EnvSpec`: 道具をどこから取り、どう組み立てるか。`installScript()` がシェルスクリプトにする

## 制約

- Vue、DOM、Node.js、unkernel のいずれにも依存しない (別の実行環境に差し替えられるようにする)
- 道具の名前 (Java、TLC など) を書かない。道具は `envs/` のデータにだけ現れる

## 強制の仕組み

- `tsconfig.core.json` は `lib` が `esnext` だけなので、DOM の型を使うと型エラーになる
- lint が `vue`、`node:*`、`unkernel`、他の層の import を error にする
