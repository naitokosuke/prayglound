# core

Linux への接続口と、環境と例の宣言

## 置くもの

- `Environment`: exec、端末、パイプでつないだプロセス
- `EnvSpec`: 道具をどこから取り、どうビルドするか。`installScript()` がシェルスクリプトにする
- `LessonSpec`: どの環境で、どのファイルを置き、何を実行し、出力から何を拾うか。`lessonScript()`、`summarize()`、`checkExpect()`
- `Catalog`: 環境と例の一覧。`validateCatalog()` が整合を確かめる

## 制約

- Vue、DOM、Node.js、unkernel のいずれにも依存しない (別の実行環境に差し替えられるようにする)
- 道具の名前 (Java、TLC など) を書かない。道具は `envs/` のデータにだけ現れる

## 強制の仕組み

- `tsconfig.core.json` は `lib` が `esnext` だけなので、DOM の型を使うと型エラーになる
- lint が `vue`、`node:*`、`unkernel`、他の層の import を error にする
