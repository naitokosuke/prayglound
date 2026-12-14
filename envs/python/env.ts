import type { EnvAsset, EnvSpec } from "../../src/core/env-spec.ts";
import { condaForge, unpackConda } from "../conda-forge.ts";

/**
 * Python の環境
 *
 * ビルドすると python と python3 が使える (~/.local/bin)
 * conda-forge の CPython 3.13 (aarch64) と、標準ライブラリの拡張モジュールが使う共有ライブラリを置く
 * 依存は python の depends から、tk (GUI) と ld_impl (リンカ) と tzdata を除いたもの
 *
 * エディタの型エラーと hover は Astral の ty (ty server) が出す。ターミナルでは ty check が使える
 * ty は PyPI の公式 wheel (aarch64) から取る。PyPI は CORS を許すのでブラウザが直接取れる
 * ~/.config/ty/ty.toml (ty のユーザー設定) で、この環境の Python を使うように指す
 * 指さないと ty は Python を見つけず、最新の版 (3.15) として確かめる
 */
const ty: EnvAsset = {
  name: "ty-1.4.0-py3-none-manylinux2014_aarch64.manylinux_2_17_aarch64.whl",
  url: "https://files.pythonhosted.org/packages/f6/5f/8458aad676b801e31a037c8ec4666f21d465482147b375a1101b26cd9c73/ty-1.4.0-py3-none-manylinux2014_aarch64.manylinux_2_17_aarch64.whl",
  sha256: "bc24f3b492c864c1e65550e975145ce9d0a7c1cb6a171a79cefdbb9539b1fd48",
  size: 16_038_828,
};

const conda = [
  condaForge(
    "linux-aarch64",
    "python-3.13.18-hd0fdf85_101_cp313.conda",
    "e9097b3bf48ccbd3462448ec4152a976bbf1cef1feab048c6f2a17e42284b237",
    23_479_895,
  ),
  condaForge(
    "linux-aarch64",
    "libpython-3.13.18-h150030a_101_cp313.conda",
    "332e623fe8ed806703e92afa3e682caed24727e53dd7c1dc7102edf6c5b9c4f7",
    8_889_690,
  ),
  condaForge(
    "linux-aarch64",
    "libmpdec-4.0.0-he30d5cf_2.conda",
    "5d6621a2229777824386164b40c67ff804fe98dd4165354cf73ee73e282a2adf",
    113_885,
  ),
  condaForge(
    "linux-aarch64",
    "libexpat-2.11.0-h4154aff_0.conda",
    "7366ffd7532a5b4698267a0b7f1aee3204aa0755d2dd2b0e6109e7e2958c9c57",
    84_960,
  ),
  condaForge(
    "linux-aarch64",
    "libffi-3.7.0-hdaad0be_1.conda",
    "b1879d78b622c5f4817fd6d77fe7ae3ab7b501542e3c2f4ac77198c54c62c189",
    63_137,
  ),
  condaForge(
    "linux-aarch64",
    "libsqlite-3.55.0-hd26f1b6_100.conda",
    "d885468db8b35c5961bcf348faf873c340ecaaddce49e14d0b8f2adc38d9d953",
    995_921,
  ),
  condaForge(
    "linux-aarch64",
    "libzlib-1.3.2-hef77f89_4.conda",
    "faeb5886b73b781af423464b431bdcf30aa2c59cda04f9861a7c404b5d1769bf",
    71_996,
  ),
  condaForge(
    "linux-aarch64",
    "liblzma-5.8.5-h5bc82ec_0.conda",
    "f7514ec0062c4515e503084d4bfdc9ce0e4d53ba12b2e4321ee7e700f70d4dcb",
    131_829,
  ),
  condaForge(
    "linux-aarch64",
    "bzip2-1.0.8-h4777abc_10.conda",
    "24eacc8a20fd7c4616566178562bef7f9344eb4a8700cfc3180fa75a6ff9d39f",
    194_694,
  ),
  condaForge(
    "linux-aarch64",
    "libuuid-2.42.4-hd6fdeab_1.conda",
    "66d4d6201d52b4e3679dcfcc73658902a1cfb1a096f9d72a7b2d93d78e13948a",
    37_956,
  ),
  condaForge(
    "linux-aarch64",
    "ncurses-6.6-h2b6f883_1.conda",
    "d69a04914139627f0a6bfd19412d6c7f1e37edc896af84a6011e07e8bc1e69fa",
    955_422,
  ),
  condaForge(
    "linux-aarch64",
    "readline-8.3-hc79d7d1_2.conda",
    "0799c1e47d1a2a6e1815f555251eb39c4ca8f570ef2597bec7dd3b708f2eddeb",
    401_156,
  ),
  condaForge(
    "linux-aarch64",
    "openssl-3.5.10-he6ad1d5_0.conda",
    "3777c7dcf266009fb0fec6577aac04d6bda0fe1a69d6daed712815aae7ac4e02",
    3_665_072,
  ),
];

export const python: EnvSpec = {
  id: "python",
  title: "Python 3.13",
  assets: [...conda, ty],
  setup: [
    ...unpackConda(conda),
    'mkdir -p "$HOME/.local/bin"',
    'ln -sf "$PREFIX/bin/python3.13" "$HOME/.local/bin/python3"',
    'ln -sf "$PREFIX/bin/python3.13" "$HOME/.local/bin/python"',
    `unzip -p "$ASSETS/${ty.name}" ty-1.4.0.data/scripts/ty > bin/ty && chmod +x bin/ty`,
    'ln -sf "$PREFIX/bin/ty" "$HOME/.local/bin/ty"',
    `mkdir -p "$HOME/.config/ty" && printf '[environment]\\npython = "%s"\\n' "$PREFIX" > "$HOME/.config/ty/ty.toml"`,
  ],
  ready:
    '"$PREFIX/bin/python3.13" -c "import decimal, hashlib, json, sqlite3, ssl" && "$PREFIX/bin/ty" --version && test -f "$HOME/.config/ty/ty.toml"',
  languageServer: {
    command: 'exec "$PREFIX/bin/ty" server',
    languages: { ".py": "python", ".pyi": "python" },
  },
};
