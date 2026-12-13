/**
 * 道具の環境の宣言
 *
 * どの道具をどこから取り、どう組み立てるかをデータで書く。アプリのコードは道具を知らない
 * 宣言は envs/<id>/env.ts に置き、envs/index.ts に登録する
 * 組み立ては Linux の中のシェルで行い、ファイルはハッシュで検証する
 */
import { shellQuote } from "./environment.ts";

/** 外から取る 1 つのファイル */
export interface EnvAsset {
  /** 組み立て中にこの名前で置く */
  readonly name: string;
  /** 取得元。CORS を許すならブラウザが直接取りにいく */
  readonly url: string;
  readonly sha256: string;
  readonly size?: number;
}

export interface EnvSpec {
  readonly id: string;
  readonly title: string;
  /** 外から取るファイル。Linux に最初からある道具だけを使う環境は空にする */
  readonly assets: readonly EnvAsset[];
  /** 組み立て。$ASSETS に取得したファイル、$PREFIX に入れる先がある。assets が空なら要らない */
  readonly setup: readonly string[];
  /** 組み立て済みかを確かめるコマンド。0 で終われば setup を飛ばす */
  readonly ready: string;
}

/** ゲストからファイルを取りにいくときのホスト名。ホスト側が fetch() で答える */
export const ASSET_HOST = "assets.prayglound.internal";

const SHA256 = /^[0-9a-f]{64}$/u;
const ID = /^[a-z0-9][a-z0-9-]*$/u;
const NAME = /^[A-Za-z0-9._-]+$/u;

/** 宣言の形を確かめる。間違いはまとめて返す */
export const validateEnvSpec = (spec: EnvSpec): string[] => {
  const errors: string[] = [];
  if (!ID.test(spec.id)) {
    errors.push(`id "${spec.id}" は英小文字、数字、ハイフンにする`);
  }
  const names = new Set<string>();
  for (const asset of spec.assets) {
    if (!SHA256.test(asset.sha256)) {
      errors.push(`${asset.name}: sha256 は 16 進 64 文字にする`);
    }
    if (!NAME.test(asset.name)) {
      errors.push(`${asset.name}: name に使えない文字がある`);
    }
    if (names.has(asset.name)) {
      errors.push(`${asset.name}: name が重なっている`);
    }
    names.add(asset.name);
    if (!asset.url.startsWith("https://")) {
      errors.push(`${asset.name}: url は https にする`);
    }
  }
  if (spec.assets.length > 0 && spec.setup.length === 0) {
    errors.push("assets を使う setup が空");
  }
  if (spec.ready.trim() === "") {
    errors.push("ready が空");
  }
  return errors;
};

/** ゲストの中で環境を置く場所 */
export const envPrefix = (spec: EnvSpec): string => `$HOME/.local/share/prayglound/envs/${spec.id}`;

/**
 * 環境を組み立てるシェルスクリプトを作る
 *
 * 組み立て済みなら何もしない。ファイルは ASSET_HOST から取り、sha256sum で確かめてから使う
 */
export const installScript = (spec: EnvSpec): string => {
  const prefix = envPrefix(spec);
  const lines = [
    "set -eu",
    `export PREFIX="${prefix}"`,
    `export ASSETS="$HOME/.cache/prayglound/assets"`,
    `if [ -d "$PREFIX" ] && ( ${spec.ready} ) >/dev/null 2>&1; then echo "prayglound: ${spec.id} は組み立て済み"; exit 0; fi`,
    'mkdir -p "$ASSETS"',
    'rm -rf "$PREFIX" && mkdir -p "$PREFIX"',
  ];
  for (const asset of spec.assets) {
    const file = `"$ASSETS"/${shellQuote(asset.name)}`;
    lines.push(
      `if ! echo ${shellQuote(`${asset.sha256}  ${asset.name}`)} | (cd "$ASSETS" && sha256sum -c --status - 2>/dev/null); then`,
      `  echo "prayglound: ${asset.name} を取得"`,
      `  curl -fsS -o ${file} http://${ASSET_HOST}/${asset.sha256}`,
      `  echo ${shellQuote(`${asset.sha256}  ${asset.name}`)} | (cd "$ASSETS" && sha256sum -c -)`,
      "fi",
    );
  }
  lines.push(
    'cd "$PREFIX"',
    ...spec.setup,
    `( ${spec.ready} )`,
    `echo "prayglound: ${spec.id} を組み立てた"`,
  );
  return `${lines.join("\n")}\n`;
};

/** sha256 から宣言のファイルを探す。ホスト側がゲストの要求に答えるときに使う */
export const findAsset = (specs: readonly EnvSpec[], sha256: string): EnvAsset | undefined =>
  specs.flatMap((spec) => spec.assets).find((asset) => asset.sha256 === sha256);
