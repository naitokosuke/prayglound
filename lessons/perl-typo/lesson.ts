import type { LessonSpec } from "../../src/core/lesson-spec.ts";

export const perlTypo: LessonSpec = {
  id: "perl-typo",
  title: "打ち間違いを perl -c で見つける",
  description: "use strict の下では、打ち間違えた変数名を perl -c が動かす前に見つける",
  env: "perl",
  files: ["report.pl"],
  run: "perl -c report.pl",
  summary: { label: "宣言のない変数", pattern: /Global symbol "(\$\w+)"/u, stream: "stderr" },
  expect: {
    exitCode: 255,
    summary: "$totl",
    diagnostics: ["perlnavigator"],
    // Perl Navigator は hover を出せない (envs/perl/env.ts)
    hover: false,
  },
};
