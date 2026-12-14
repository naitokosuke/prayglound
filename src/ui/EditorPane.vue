<script setup lang="ts" vapor>
// ファイルをタブで切り替えて書き換えるエディタ。どのライブラリで描くかは知らず、createEditor を受け取って使う
// 中身は revision が変わったときだけ入れ替える。打っている途中の書き換えは edit で親に返すだけにする
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import type { CodeEditor, CreateEditor } from "./editor/editor.ts";
import TabList from "./TabList.vue";

export interface EditableFile {
  readonly name: string;
  readonly content: string;
}

const { files, revision, createEditor } = defineProps<{
  files: readonly EditableFile[];
  revision: number;
  createEditor: CreateEditor;
}>();
const emit = defineEmits<{ edit: [name: string, content: string]; run: [] }>();

const host = useTemplateRef<HTMLDivElement>("host");
const current = shallowRef(files.at(0)?.name ?? "");
let editor: CodeEditor | undefined;
let disposed = false;

const tabs = (): { id: string; label: string }[] =>
  files.map((file) => ({ id: file.name, label: file.name }));

const load = (): void => {
  if (editor === undefined) {
    return;
  }
  editor.load(files.map((file) => ({ path: file.name, text: file.content })));
  if (!files.some((file) => file.name === current.value)) {
    current.value = files.at(0)?.name ?? "";
  }
  editor.show(current.value);
};

onMounted(async () => {
  const element = host.value;
  if (element === null) {
    return;
  }
  const created = await createEditor(element, {
    run: () => {
      emit("run");
    },
  });
  if (disposed) {
    created.destroy();
    return;
  }
  editor = created;
  editor.onChange((path, text) => {
    emit("edit", path, text);
  });
  load();
});

watch(
  () => revision,
  () => {
    load();
  },
);

const select = (name: string): void => {
  current.value = name;
  editor?.show(name);
  editor?.focus();
};

onBeforeUnmount(() => {
  disposed = true;
  editor?.destroy();
});
</script>

<template>
  <div class="pane">
    <TabList label="ファイル" :tabs="tabs()" :selected="current" @select="select" />
    <div ref="host" class="host" />
  </div>
</template>

<style scoped>
.pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}
.host {
  flex: 1;
  min-height: 0;
  overflow: hidden;

  & :deep(.cm-editor) {
    height: 100%;
  }
}
</style>
