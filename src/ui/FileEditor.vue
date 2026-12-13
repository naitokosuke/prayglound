<script setup lang="ts" vapor>
// 複数のテキストファイルをタブで切り替えて書き換える。書き換えは edit で親に返し、中身は親が持つ
import { computed, shallowRef } from "vue";

export interface EditableFile {
  readonly name: string;
  readonly content: string;
}

const { files } = defineProps<{ files: readonly EditableFile[] }>();
const emit = defineEmits<{ edit: [name: string, content: string] }>();

const picked = shallowRef("");
// 選んだファイルがなくなったら (例を替えたら) 最初のファイルを出す
const current = computed(() => files.find((file) => file.name === picked.value) ?? files.at(0));

const pick = (event: MouseEvent): void => {
  const { currentTarget } = event;
  if (currentTarget instanceof HTMLButtonElement) {
    picked.value = currentTarget.dataset["name"] ?? "";
  }
};

const onInput = (event: Event): void => {
  const { target } = event;
  if (current.value !== undefined && target instanceof HTMLTextAreaElement) {
    emit("edit", current.value.name, target.value);
  }
};
</script>

<template>
  <div class="editor">
    <div class="tabs" role="tablist">
      <button
        v-for="file in files"
        :key="file.name"
        type="button"
        role="tab"
        :aria-selected="file.name === current?.name"
        class="tab"
        :data-name="file.name"
        @click="pick"
      >{{ file.name }}</button>
    </div>
    <textarea
      v-if="current !== undefined"
      :key="current.name"
      class="text"
      :aria-label="current.name"
      :value="current.content"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      wrap="off"
      @input="onInput"
    />
  </div>
</template>

<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
}
.tab {
  min-height: 36px;
  padding: 0 10px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;

  &[aria-selected="true"] {
    font-weight: bold;
  }
}
.text {
  flex: 1;
  min-height: 240px;
  width: 100%;
  padding: 8px;
  border: 0;
  border-top: 1px solid var(--color-border);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.875rem;
  tab-size: 4;
  resize: vertical;
}
</style>
