import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const denoPermission: LessonSpec = {
  id: "deno-permission",
  title: "Deno は許可なしにファイルを読ませない",
  description: "そのまま動かすと読み込みを断られる。deno run --allow-read read.ts にすると読める",
  env: "deno",
  files: ["notes.txt", "read.ts"],
  run: "deno run read.ts",
  summary: {
    label: "足りない許可",
    pattern: /run again with the (--allow-\w+) flag/u,
    stream: "stderr",
  },
  expect: { exitCode: 1, summary: "--allow-read" },
};
