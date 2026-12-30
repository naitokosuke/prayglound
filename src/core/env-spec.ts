/**
 * 道具の環境の宣言
 *
 * どの道具をどこから取り、どうビルドするかをデータで書く。アプリのコードは道具を知らない
 * 宣言は envs/<id>/env.ts に置き、envs/index.ts に登録する
 * ビルドは Linux の中のシェルで行い、ファイルはハッシュで検証する
 */
import { shellQuote } from "./environment.ts";

/** 外から取る 1 つのファイル */
export interface EnvAsset {
  /** ビルド中にこの名前で置く */
  readonly name: string;
  /** 取得元。CORS を許すならブラウザが直接取りにいく */
  readonly url: string;
  readonly sha256: string;
  readonly size?: number;
}

export interface EnvBadge {
  readonly label: string;
  readonly hue: number;
}

export interface EnvSpec {
  readonly id: string;
  readonly title: string;
  readonly tagline?: string;
  readonly badge?: EnvBadge;
  /** 外から取るファイル。Linux に最初からある道具だけを使う環境は空にする */
  readonly assets: readonly EnvAsset[];
  /** ビルド。$ASSETS に取得したファイル、$PREFIX に入れる先がある。assets が空なら要らない */
  readonly setup: readonly string[];
  /** ビルド済みかを確かめるコマンド。0 で終われば setup を飛ばす */
  readonly ready: string;
  /** エディタにつなぐ言語サーバ。ない環境では省く */
  readonly languageServer?: LanguageServerSpec;
}

/**
 * 標準入出力で LSP を話す言語サーバ
 *
 * エディタは書いているファイルをサーバに渡し、型エラーや hover を受け取る
 */
export interface LanguageServerSpec {
  /** 起動するシェルの一文。例のディレクトリで実行し、$PREFIX に環境の場所が入る */
  readonly command: string;
  /** サーバに渡すファイルの拡張子 (ドットから) と、LSP の languageId */
  readonly languages: Readonly<Record<string, string>>;
}

/** ゲストからファイルを取りにいくときのホスト名。ホスト側が fetch() で答える */
export const ASSET_HOST = "assets.prayglound.internal";

const SHA256 = /^[0-9a-f]{64}$/u;
const ID = /^[a-z0-9][a-z0-9-]*$/u;
const NAME = /^[A-Za-z0-9._-]+$/u;

const BADGE_LABEL = /^[A-Za-z0-9+#]{1,3}$/u;

const EXTENSION = /^\.[A-Za-z0-9]+$/u;

const validateLanguageServer = (server: LanguageServerSpec): string[] => {
  const errors: string[] = [];
  if (server.command.trim() === "") {
    errors.push("languageServer.command が空");
  }
  const extensions = Object.keys(server.languages);
  if (extensions.length === 0) {
    errors.push("languageServer.languages が空");
  }
  for (const extension of extensions.filter((candidate) => !EXTENSION.test(candidate))) {
    errors.push(`languageServer.languages: "${extension}" はドットから始まる拡張子にする`);
  }
  return errors;
};

const validateBadge = (badge: EnvBadge): string[] => {
  const errors: string[] = [];
  if (!BADGE_LABEL.test(badge.label)) {
    errors.push(`badge.label "${badge.label}" は 1 から 3 文字にする`);
  }
  if (!(badge.hue >= 0 && badge.hue < 360)) {
    errors.push(`badge.hue ${String(badge.hue)} は 0 以上 360 未満にする`);
  }
  return errors;
};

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
  if (spec.languageServer !== undefined) {
    errors.push(...validateLanguageServer(spec.languageServer));
  }
  if (spec.badge !== undefined) {
    errors.push(...validateBadge(spec.badge));
  }
  return errors;
};

/** ゲストの中で環境を置く場所 */
export const envPrefix = (spec: EnvSpec): string => `$HOME/.local/share/prayglound/envs/${spec.id}`;

/**
 * 環境をビルドするシェルスクリプトを作る
 *
 * ビルド済みなら何もしない。ファイルは ASSET_HOST から取り、sha256sum で確かめてから使う
 */
export const installScript = (spec: EnvSpec): string => {
  const prefix = envPrefix(spec);
  const lines = [
    "set -eu",
    `export PREFIX="${prefix}"`,
    `export ASSETS="$HOME/.cache/prayglound/assets"`,
    `if [ -d "$PREFIX" ] && ( ${spec.ready} ) >/dev/null 2>&1; then echo "prayglound: ${spec.id} はビルド済み"; exit 0; fi`,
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
    ...spec.assets.map((asset) => `rm -f "$ASSETS"/${shellQuote(asset.name)}`),
    `echo "prayglound: ${spec.id} をビルドした"`,
  );
  return `${lines.join("\n")}\n`;
};

/** 言語サーバを例のディレクトリで起動するシェルスクリプトを作る。環境はビルド済みにしておく */
export const languageServerScript = (
  spec: EnvSpec,
  server: LanguageServerSpec,
  cwd: string,
): string =>
  ["set -eu", `export PREFIX="${envPrefix(spec)}"`, `cd ${shellQuote(cwd)}`, server.command].join(
    "\n",
  );

/** ファイル名から言語サーバに渡す languageId を引く。渡さないファイルなら undefined */
export const languageIdOf = (server: LanguageServerSpec, path: string): string | undefined => {
  const dot = path.lastIndexOf(".");
  return dot === -1 ? undefined : server.languages[path.slice(dot)];
};

/** sha256 から宣言のファイルを探す。ホスト側がゲストの要求に答えるときに使う */
export const findAsset = (specs: readonly EnvSpec[], sha256: string): EnvAsset | undefined =>
  specs.flatMap((spec) => spec.assets).find((asset) => asset.sha256 === sha256);
