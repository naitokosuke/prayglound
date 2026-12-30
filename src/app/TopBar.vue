<script setup lang="ts" vapor>
import AppIcon from "../ui/AppIcon.vue";
import type { IconName } from "../ui/icons.ts";
import { publishLink, useFlash } from "./browser.ts";
import { type Theme, useTheme } from "./useTheme.ts";

const { status, shareUrl } = defineProps<{
  status: { readonly text: string; readonly tone: string };
  shareUrl: () => Promise<string>;
}>();

const THEME_ICON: Record<Theme, IconName> = { system: "monitor", light: "sun", dark: "moon" };
const THEME_LABEL: Record<Theme, string> = {
  system: "テーマ: システムに合わせる",
  light: "テーマ: ライト",
  dark: "テーマ: ダーク",
};

const { theme, cycle: cycleTheme } = useTheme();
const { on: shared, flash } = useFlash();

const share = async (): Promise<void> => {
  await publishLink(await shareUrl());
  flash();
};
</script>

<template>
  <header class="top">
    <a aria-label="prayglound" class="brand" href="./">
      <svg aria-hidden="true" class="logo" height="28" viewBox="0 0 32 32" width="28">
        <defs>
          <linearGradient id="logo-fill" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stop-color="var(--accent)" />
            <stop offset="1" stop-color="var(--accent-alt)" />
          </linearGradient>
        </defs>
        <rect fill="url(#logo-fill)" height="32" rx="9" width="32" />
        <path
          d="M9 11l6 5-6 5M17 21h6"
          fill="none"
          stroke="var(--on-accent)"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2.6"
        />
      </svg>
      <span class="name">prayglound</span>
    </a>
    <p class="pitch">ブラウザの中の Linux で、どの言語もすぐ試せる</p>
    <span class="status" :data-tone="status.tone" role="status">{{ status.text }}</span>
    <button type="button" class="ghost" @click="share">
      <AppIcon :name="shared ? 'check' : 'link'" />
      {{ shared ? "コピーしました" : "共有" }}
    </button>
    <button
      type="button"
      class="ghost square"
      :aria-label="THEME_LABEL[theme]"
      :title="THEME_LABEL[theme]"
      @click="cycleTheme"
    >
      <AppIcon :name="THEME_ICON[theme]" />
    </button>
  </header>
</template>

<style scoped>
.top {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 52px;
  padding: 0 14px;
  border-block-end: 1px solid var(--border);
  background: var(--surface);
}
.brand {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--fg);
  text-decoration: none;
}
.logo {
  flex: none;
  filter: drop-shadow(0 2px 6px var(--accent-soft));
}
.name {
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}
.pitch {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding-inline-start: 12px;
  overflow: hidden;
  border-inline-start: 1px solid var(--border);
  color: var(--fg-subtle);
  font-size: 0.8125rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.status {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  max-width: 44ch;
  min-height: 30px;
  padding: 0 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--fg-muted);
  font-size: 0.75rem;
  white-space: nowrap;

  &::before {
    content: "";
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--fg-subtle);
  }
  &[data-tone="ok"]::before {
    background: var(--success);
    box-shadow: 0 0 0 3px var(--success-soft);
  }
  &[data-tone="error"] {
    border-color: var(--danger);
    color: var(--danger);
  }
  &[data-tone="error"]::before {
    background: var(--danger);
  }
  &[data-tone="working"]::before {
    background: var(--accent);
    animation: pulse 900ms ease-in-out infinite alternate;
  }
}
@keyframes pulse {
  to {
    opacity: 0.3;
    scale: 0.7;
  }
}
.ghost {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-small);
  background: none;
  color: var(--fg-muted);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
  transition:
    background 120ms,
    color 120ms,
    border-color 120ms;

  &:hover:not(:disabled) {
    border-color: var(--border-strong);
    background: var(--surface-hover);
    color: var(--fg);
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
  &.square {
    width: 32px;
    padding: 0;
  }
}

@media (width < 900px) {
  .top {
    gap: 8px;
    padding: 0 10px;
  }
  .pitch {
    display: none;
  }
  .status {
    flex: 0 1 auto;
    min-width: 0;
    margin-inline-start: auto;
    text-overflow: ellipsis;
  }
}
</style>
