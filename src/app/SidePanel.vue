<script setup lang="ts" vapor>
import { computed, nextTick, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import AppIcon from "../ui/AppIcon.vue";
import HueBadge from "../ui/HueBadge.vue";

export interface SideEnv {
  readonly id: string;
  readonly title: string;
  readonly tagline: string;
  readonly badge: { readonly label: string; readonly hue: number };
  readonly state: "idle" | "building" | "ready" | "failed";
}

export interface SideLesson {
  readonly id: string;
  readonly title: string;
}

const { envs, envId, lessons, lessonId } = defineProps<{
  envs: readonly SideEnv[];
  envId: string;
  lessons: readonly SideLesson[];
  lessonId: string;
}>();
const emit = defineEmits<{ "select-env": [id: string]; "select-lesson": [id: string] }>();

const STATE_LABEL: Record<SideEnv["state"], string> = {
  idle: "",
  building: "ビルド中",
  ready: "ビルド済み",
  failed: "ビルド失敗",
};

const query = shallowRef("");
const root = useTemplateRef<HTMLElement>("root");

const reveal = async (): Promise<void> => {
  await nextTick();
  for (const current of root.value?.querySelectorAll('[aria-current="true"]') ?? []) {
    current.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
};

onMounted(reveal);
watch(() => [envId, lessonId], reveal);

const visible = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return needle === ""
    ? envs
    : envs.filter((env) => `${env.title} ${env.tagline} ${env.id}`.toLowerCase().includes(needle));
});

const idOf = (event: MouseEvent): string | undefined =>
  event.currentTarget instanceof HTMLButtonElement ? event.currentTarget.dataset["id"] : undefined;

const pickEnv = (event: MouseEvent): void => {
  const id = idOf(event);
  if (id !== undefined) {
    emit("select-env", id);
  }
};

const pickLesson = (event: MouseEvent): void => {
  const id = idOf(event);
  if (id !== undefined) {
    emit("select-lesson", id);
  }
};

const onQuery = (event: Event): void => {
  if (event.target instanceof HTMLInputElement) {
    query.value = event.target.value;
  }
};
</script>

<template>
  <nav ref="root" aria-label="言語と例" class="side">
    <label class="search">
      <AppIcon name="search" />
      <input
        aria-label="言語を探す"
        autocomplete="off"
        class="query"
        placeholder="言語を探す"
        spellcheck="false"
        type="search"
        :value="query"
        @input="onQuery"
      >
    </label>

    <section class="group">
      <h2 class="heading">言語 <span class="count">{{ envs.length }}</span></h2>
      <ul class="list envs">
        <li v-for="env in visible" :key="env.id">
          <button
            type="button"
            class="row"
            :data-id="env.id"
            :aria-current="env.id === envId ? 'true' : undefined"
            :title="env.tagline"
            @click="pickEnv"
          >
            <HueBadge :label="env.badge.label" :hue="env.badge.hue" />
            <span class="title">{{ env.title }}</span>
            <span
              v-if="env.state !== 'idle'"
              class="state"
              role="img"
              :data-state="env.state"
              :aria-label="STATE_LABEL[env.state]"
              :title="STATE_LABEL[env.state]"
            />
          </button>
        </li>
        <li v-if="visible.length === 0" class="none">見つかりません</li>
      </ul>
    </section>

    <section class="group">
      <h2 class="heading">例 <span class="count">{{ lessons.length }}</span></h2>
      <ul class="list lessons">
        <li v-for="lesson in lessons" :key="lesson.id">
          <button
            type="button"
            class="row lesson"
            :data-id="lesson.id"
            :aria-current="lesson.id === lessonId ? 'true' : undefined"
            @click="pickLesson"
          >
            <span class="title">{{ lesson.title }}</span>
          </button>
        </li>
        <li v-if="lessons.length === 0" class="none">この言語の例はまだありません</li>
      </ul>
    </section>
  </nav>
</template>

<style scoped>
.side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 248px;
  min-height: 0;
  padding: 12px 10px;
  overflow-y: auto;
  border-inline-end: 1px solid var(--border);
  background: var(--surface);
}
.search {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-small);
  background: var(--bg);
  color: var(--fg-subtle);

  &:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }
}
.query {
  flex: 1;
  min-width: 0;
  min-height: 32px;
  border: 0;
  outline: none;
  background: none;
  color: var(--fg);
  font: inherit;
  font-size: 0.8125rem;

  &::placeholder {
    color: var(--fg-subtle);
  }
}
.heading {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0 0 4px;
  padding-inline: 8px;
  color: var(--fg-subtle);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
}
.count {
  padding: 0 6px;
  border-radius: 999px;
  background: var(--surface-raised);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0;
}
.list {
  display: grid;
  gap: 1px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  min-height: 36px;
  padding: 4px 8px;
  border: 0;
  border-radius: var(--radius-small);
  background: none;
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8125rem;
  text-align: start;
  cursor: pointer;
  transition:
    background 120ms,
    color 120ms;

  &:hover {
    background: var(--surface-hover);
    color: var(--fg);
  }
  &[aria-current="true"] {
    background: var(--accent-soft);
    color: var(--fg);
    font-weight: 600;
  }
}
.lesson {
  position: relative;
  padding-inline-start: 18px;
  line-height: 1.35;

  &::before {
    content: "";
    position: absolute;
    inset-block: 8px;
    inset-inline-start: 8px;
    width: 2px;
    border-radius: 2px;
    background: var(--border-strong);
  }
  &[aria-current="true"]::before {
    background: var(--accent);
  }
}
.title {
  flex: 1;
  min-width: 0;
}
.state {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--fg-subtle);

  &[data-state="ready"] {
    background: var(--success);
  }
  &[data-state="failed"] {
    background: var(--danger);
  }
  &[data-state="building"] {
    background: var(--accent);
    animation: pulse 900ms ease-in-out infinite alternate;
  }
}
.none {
  padding: 6px 8px;
  color: var(--fg-subtle);
  font-size: 0.75rem;
}
@keyframes pulse {
  to {
    opacity: 0.25;
    scale: 0.7;
  }
}

@media (width < 900px) {
  .side {
    gap: 8px;
    width: auto;
    padding: 8px;
    overflow: visible;
    border-inline-end: 0;
    border-block-end: 1px solid var(--border);
  }
  .search,
  .heading {
    display: none;
  }
  .list {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .row {
    width: auto;
    border: 1px solid var(--border);
    white-space: nowrap;
  }
  .lesson {
    padding-inline-start: 10px;

    &::before {
      display: none;
    }
  }
}
</style>
