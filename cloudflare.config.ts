import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./deploy/worker.ts" with { type: "cf-worker" };

// 静的アセットを先に返し、無いパス (分割した大きなファイル) だけを Worker が返す
export default defineConfig({
  worker: {
    name: "prayglound",
    compatibilityDate: "2026-12-01",
    entrypoint,
    env: {
      ASSETS: bindings.assets(),
    },
  },
});
