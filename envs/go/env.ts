import type { EnvSpec } from "../../src/core/env-spec.ts";

const toolchain = {
  name: "go1.27.5.linux-arm64.tar.gz",
  url: "https://dl.google.com/go/go1.27.5.linux-arm64.tar.gz",
  sha256: "6646f0fca41f88090aef3ebbfc2b93a80b33c329f16f8a140302809eea0ebbdb",
  size: 67_208_130,
};

const unused = ["go/test", "go/api", "go/doc", "go/misc", "*_test.go", "testdata"];

const warmedPackages = [
  "bufio",
  "errors",
  "fmt",
  "maps",
  "math",
  "os",
  "slices",
  "sort",
  "strconv",
  "strings",
  "sync",
  "time",
];

export const go: EnvSpec = {
  id: "go",
  title: "Go",
  tagline: "Go 1.27 のコンパイラと標準ライブラリ。ネットワークなしで go run できる",
  badge: { label: "Go", hue: 200 },
  assets: [toolchain],
  setup: [
    `tar -xzf "$ASSETS/${toolchain.name}" ${unused.map((pattern) => `--exclude='${pattern}'`).join(" ")}`,
    '"$PREFIX/go/bin/go" env -w GOTOOLCHAIN=local GOPROXY=off GOFLAGS=-mod=mod CGO_ENABLED=0',
    'mkdir -p "$HOME/.local/bin"',
    'ln -sf "$PREFIX/go/bin/go" "$HOME/.local/bin/go"',
    'ln -sf "$PREFIX/go/bin/gofmt" "$HOME/.local/bin/gofmt"',
    'echo "prayglound: 標準ライブラリをコンパイルして go run を速くする (数分かかる)"',
    `"$PREFIX/go/bin/go" build ${warmedPackages.join(" ")}`,
  ],
  ready: '"$PREFIX/go/bin/go" version && test "$("$PREFIX/go/bin/go" env GOTOOLCHAIN)" = local',
};
