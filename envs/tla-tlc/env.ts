import type { EnvSpec } from "../../src/core/env-spec.ts";

/**
 * TLA+ と TLC の環境
 *
 * ビルドすると tlc コマンドが使える (~/.local/bin/tlc)
 * Java は PyPI の jdk4py (OpenJDK 25, aarch64) から取る。PyPI は CORS を許すのでブラウザが直接取れる
 * tla2tools.jar の GitHub Releases は CORS を許さないので、配信元の /mirror/ に置く (scripts/fetch-assets.ts)
 * tla2tools.jar は安定版 (Latest) の v1.7.4 に固定する。v1.8.0 は pre-release で、同じ URL のファイルが
 * 差し替えられ (2026-12-12 に確認)、sha256 の照合が通らなくなる
 */
export const tlaTlc: EnvSpec = {
  id: "tla-tlc",
  title: "TLA+",
  tagline: "仕様を書き、TLC で全状態を検査する",
  badge: { label: "TLA", hue: 20 },
  assets: [
    {
      name: "jdk4py.whl",
      url: "https://files.pythonhosted.org/packages/21/63/b62fcdbc1a186330c45beb60ba0db4ec827a387eb850b0c42b90503938f9/jdk4py-25.0.5.1-py3-none-manylinux_2_17_aarch64.whl",
      sha256: "c301be7519ab32b10b40fe8b541167dce2e3ea19d575af236d86932cdabf0d94",
      size: 34_746_808,
    },
    {
      name: "tla2tools.jar",
      url: "https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar",
      sha256: "936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88",
      size: 2_274_532,
    },
  ],
  setup: [
    "unzip -q \"$ASSETS/jdk4py.whl\" 'jdk4py/java-runtime/*' -d unpacked",
    "mv unpacked/jdk4py/java-runtime jre && rm -rf unpacked",
    // wheel の zip は実行ビットを持たない
    "chmod +x jre/bin/* jre/lib/jspawnhelper",
    'cp "$ASSETS/tla2tools.jar" .',
    "mkdir -p bin",
    // C1 だけで動かすと小さなモデルでは速い (計測: Shanghai 3x8 で 50.6 秒が 33.1 秒)
    "cat > bin/tlc <<EOF",
    "#!/bin/sh",
    'exec "$PREFIX/jre/bin/java" -XX:TieredStopAtLevel=1 -XX:+UseSerialGC -cp "$PREFIX/tla2tools.jar" tlc2.TLC "\\$@"',
    "EOF",
    "chmod +x bin/tlc",
    'mkdir -p "$HOME/.local/bin" && ln -sf "$PREFIX/bin/tlc" "$HOME/.local/bin/tlc"',
  ],
  ready:
    '"$PREFIX/jre/bin/java" -version && test -f "$PREFIX/tla2tools.jar" && test -x "$PREFIX/bin/tlc"',
};
