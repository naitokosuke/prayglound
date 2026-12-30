<script setup lang="ts" vapor>
import { computed, onBeforeUnmount, onMounted } from "vue";
import SplitView from "../ui/SplitView.vue";
import { onGlobalKeydown, useSplitRatio } from "./browser.ts";
import { badgeOf } from "./catalog.ts";
import EditorCard from "./EditorCard.vue";
import ResultCard, { type CheckRow, type Step } from "./ResultCard.vue";
import SidePanel, { type SideEnv } from "./SidePanel.vue";
import TopBar from "./TopBar.vue";
import { useLab } from "./useLab.ts";

const PERSISTENCE_LABEL = {
  persistent: "変更をこのブラウザに保存",
  snapshot: "別のタブが使用中のため保存なし",
  none: "保存なし",
} as const;

const lab = useLab();
const {
  phase,
  activity,
  support,
  terminal,
  persistence,
  running,
  measurements,
  runs,
  buildLog,
  envs,
  envId,
  envStates,
  lessons,
  lessonId,
  draft,
  server,
  checks,
} = lab;
const { ratio, resize } = useSplitRatio();

const env = computed(() => envs.find((candidate) => candidate.id === envId.value));
const lesson = computed(() => lessons.value.find((candidate) => candidate.id === lessonId.value));
const badge = computed(() => (env.value === undefined ? undefined : badgeOf(env.value)));

const status = computed(() => {
  switch (phase.value) {
    case "checking":
      return { text: "ブラウザを確認しています", tone: "working" };
    case "unsupported":
      return { text: "このブラウザでは動きません", tone: "error" };
    case "booting":
      return { text: "Linux を起動しています", tone: "working" };
    case "busy":
      return { text: activity.value, tone: "working" };
    case "ready":
      return { text: "準備完了", tone: "ok" };
    case "failed":
      return { text: "起動に失敗しました", tone: "error" };
    default:
      return phase.value satisfies never;
  }
});

const canRun = computed(
  () => draft.value !== undefined && phase.value !== "unsupported" && phase.value !== "failed",
);

const notices = computed(() => [
  ...(support.value?.problems ?? []),
  ...(support.value !== undefined && !support.value.crossOriginIsolated
    ? ["cross-origin isolated でないため 1 CPU で動きます"]
    : []),
]);

const sideEnvs = computed<SideEnv[]>(() =>
  envs.map((spec) => ({
    id: spec.id,
    title: spec.title,
    tagline: spec.tagline ?? "",
    badge: badgeOf(spec),
    state: envStates.value.get(spec.id) ?? "idle",
  })),
);

const LINUX_STEP: Record<typeof phase.value, Step["state"]> = {
  checking: "pending",
  unsupported: "pending",
  booting: "active",
  failed: "error",
  busy: "done",
  ready: "done",
};
const ENV_STEP: Record<SideEnv["state"], Step["state"]> = {
  idle: "pending",
  building: "active",
  ready: "done",
  failed: "error",
};

const steps = computed<Step[]>(() => [
  {
    id: "browser",
    label: "ブラウザを確認",
    state: phase.value === "checking" ? "active" : phase.value === "unsupported" ? "error" : "done",
  },
  { id: "linux", label: "Linux (Debian 13、aarch64) を起動", state: LINUX_STEP[phase.value] },
  {
    id: "env",
    label: `${env.value?.title ?? "環境"} を準備`,
    state: ENV_STEP[envStates.value.get(envId.value) ?? "idle"],
  },
]);

const checkRows = computed<CheckRow[]>(() =>
  checks.value.map(({ lesson: spec, result }) => {
    const owner = envs.find((candidate) => candidate.id === spec.env);
    return {
      id: spec.id,
      title: spec.title,
      envTitle: owner?.title ?? spec.env,
      badge: owner === undefined ? { label: "?", hue: 0 } : badgeOf(owner),
      status: result.status,
      detail: result.detail,
      ms: result.ms,
    };
  }),
);

const serverState = computed(() => {
  if (env.value?.languageServer === undefined || lesson.value === undefined) {
    return "none";
  }
  return server.value === undefined ? "starting" : "connected";
});

const selectEnv = (id: string): void => {
  envId.value = id;
};

const selectLesson = (id: string): void => {
  lessonId.value = id;
};

const openLesson = (id: string): void => {
  const target = checks.value.find((check) => check.lesson.id === id);
  if (target !== undefined) {
    lab.open(target.lesson);
  }
};

const run = (): void => {
  if (canRun.value) {
    void lab.run();
  }
};

const copyReport = (): void => {
  void lab.copyReport();
};

let offKeydown: (() => void) | undefined;

onMounted(() => {
  offKeydown = onGlobalKeydown((event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.defaultPrevented) {
      event.preventDefault();
      run();
    }
  });
  void lab.start();
});
onBeforeUnmount(() => {
  offKeydown?.();
});
</script>

<template>
  <div class="app">
    <TopBar :status :share-url="lab.shareUrl" />

    <ul v-if="notices.length > 0" class="notices">
      <li v-for="notice in notices" :key="notice">{{ notice }}</li>
    </ul>

    <div class="body">
      <SidePanel
        :envs="sideEnvs"
        :env-id
        :lessons
        :lesson-id
        @select-env="selectEnv"
        @select-lesson="selectLesson"
      />

      <main class="work">
        <SplitView :ratio label="エディタと結果の幅" @resize="resize">
          <template #first>
            <EditorCard
              :badge="badge ?? null"
              :title="lesson?.title ?? env?.title ?? ''"
              :description="lesson?.description ?? env?.tagline ?? ''"
              :server-state
              :draft="draft ?? null"
              :server="server ?? null"
              :running="running !== undefined"
              :can-run
              @edit="lab.edit"
              @set-run="lab.setRun"
              @run="run"
              @stop="lab.stop"
              @reset="lab.reset"
            />
          </template>
          <template #second>
            <ResultCard
              :runs
              :steps
              :ready="phase === 'ready'"
              :terminal="terminal ?? null"
              :check-rows
              :build-log
              :measurements
              @clear-runs="lab.clearRuns"
              @check-all="lab.checkAll"
              @check-one="lab.checkOne"
              @open="openLesson"
              @copy-report="copyReport"
            />
          </template>
        </SplitView>
      </main>
    </div>

    <footer class="foot">
      <span class="foot-item">
        <span class="dot" :data-tone="status.tone" aria-hidden="true" />
        Debian 13 · aarch64 · unkernel
      </span>
      <span v-if="persistence !== undefined" class="foot-item">{{
        PERSISTENCE_LABEL[persistence]
      }}</span>
      <span class="foot-item end">{{ envs.length }} 言語 · {{ checks.length }} 例</span>
    </footer>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100dvh;
}
.notices {
  margin: 0;
  padding: 8px 16px;
  list-style: none;
  background: var(--warning-bg);
  color: var(--warning-fg);
  font-size: 0.8125rem;
}
.body {
  display: flex;
  flex: 1;
  min-height: 0;
}
.work {
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 12px 8px 12px 12px;
}
.foot {
  display: flex;
  gap: 16px;
  align-items: center;
  min-height: 26px;
  padding: 0 14px;
  border-block-start: 1px solid var(--border);
  background: var(--surface);
  color: var(--fg-subtle);
  font-size: 0.6875rem;
}
.foot-item {
  display: inline-flex;
  gap: 6px;
  align-items: center;

  &.end {
    margin-inline-start: auto;
  }
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--fg-subtle);

  &[data-tone="ok"] {
    background: var(--success);
  }
  &[data-tone="error"] {
    background: var(--danger);
  }
  &[data-tone="working"] {
    background: var(--accent);
  }
}

@media (width < 900px) {
  .app {
    height: auto;
    min-height: 100dvh;
  }
  .body {
    flex-direction: column;
  }
  .work {
    padding: 8px;
  }
}
</style>
