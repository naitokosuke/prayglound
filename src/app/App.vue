<script setup lang="ts" vapor>
// vapor 属性がないと Vize が VaporComponent として型付けしない
import { onMounted, shallowRef } from "vue";
import FileEditor from "../ui/FileEditor.vue";
import TerminalView from "../ui/TerminalView.vue";
import { useLab } from "./useLab.ts";

const lab = useLab();
const { phase, support, terminal, measurements, log, envs, envId, lessons, lessonId, draft } = lab;
const copied = shallowRef(false);

onMounted(() => {
  void lab.inspect();
});

const onRunInput = (event: Event): void => {
  if (event.target instanceof HTMLInputElement) {
    lab.setRun(event.target.value);
  }
};

const copyReport = async (): Promise<void> => {
  await navigator.clipboard.writeText(lab.report());
  copied.value = true;
};
</script>

<template>
  <main class="lab">
    <header>
      <h1>prayglound</h1>
      <p>ブラウザの中の Linux で、道具を組み立てて動かす</p>
    </header>

    <section aria-label="このブラウザの対応状況" class="support">
      <p v-if="support === undefined">ブラウザを調べています</p>
      <template v-else>
        <p>Linux の起動: {{ support.bootable ? "できます" : "できません" }}</p>
        <p
        >cross-origin isolated: {{ support.crossOriginIsolated ? "はい" : "いいえ (1 CPU で動きます)" }}</p>
        <p v-for="problem in support.problems" :key="problem" class="problem">{{ problem }}</p>
      </template>
    </section>

    <section aria-label="操作" class="actions">
      <button type="button" :disabled="phase !== 'idle' && phase !== 'failed'" @click="lab.boot">
        1. Linux を起動
      </button>
      <span class="phase">状態: {{ phase }}</span>
    </section>

    <section aria-label="環境" class="actions">
      <label>
        2. 環境
        <select v-model="envId">
          <option v-for="spec in envs" :key="spec.id" :value="spec.id">{{ spec.title }}</option>
        </select>
      </label>
      <button type="button" :disabled="phase !== 'ready'" @click="lab.install">組み立てる</button>
      <span class="hint">組み立てた道具は端末からも使える</span>
    </section>

    <section aria-label="例" class="actions">
      <label>
        3. 例
        <select v-model="lessonId" :disabled="lessons.length === 0">
          <option v-for="lesson in lessons" :key="lesson.id" :value="lesson.id">{{
            lesson.title
          }}</option>
        </select>
      </label>
      <button type="button" :disabled="phase !== 'ready' || lessons.length === 0" @click="lab.run"
      >実行</button>
      <span v-if="lessons.length === 0" class="hint">この環境の例はまだない</span>
    </section>

    <section v-if="draft !== undefined" aria-label="例のファイル" class="draft">
      <FileEditor class="pane" :files="draft.files" @edit="lab.edit" />
      <div class="actions">
        <label class="command">
          実行するコマンド
          <input type="text" :value="draft.run" spellcheck="false" @input="onRunInput">
        </label>
        <button type="button" :disabled="!draft.edited" @click="lab.reset">元に戻す</button>
      </div>
      <p class="hint"
      >ファイルとコマンドは書き換えて実行できる。書き換えると期待の値とは突き合わせない</p>
    </section>

    <section aria-label="計測結果" class="results">
      <table v-if="measurements.length > 0">
        <thead>
          <tr>
            <th scope="col">段階</th>
            <th scope="col">秒</th>
            <th scope="col">メモ</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="m in measurements" :key="m.id">
            <td>{{ m.label }}</td>
            <td>{{ (m.ms / 1000).toFixed(2) }}</td>
            <td>{{ m.note }}</td>
          </tr>
        </tbody>
      </table>
      <button v-if="measurements.length > 0" type="button" @click="copyReport">
        {{ copied ? "コピーしました" : "計測結果をコピー" }}
      </button>
    </section>

    <div class="panes">
      <section aria-label="端末" class="pane">
        <p v-if="terminal === undefined" class="placeholder"
        >起動すると、ここに Debian の端末が開きます</p>
        <TerminalView v-else :port="terminal" />
      </section>
      <section aria-label="組み立てと実行の出力" class="pane">
        <pre class="log">{{ log }}</pre>
      </section>
    </div>
  </main>
</template>

<style scoped>
.lab {
  max-width: 1240px;
  margin: 0 auto;
  padding: 16px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  margin-top: 8px;

  & button,
  & select {
    min-height: 44px;
    padding: 0 14px;
  }
}
.draft {
  margin-top: 12px;
}
.command {
  display: flex;
  flex: 1;
  gap: 8px;
  align-items: center;

  & input {
    flex: 1;
    min-height: 44px;
    padding: 0 8px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
}
.hint {
  color: var(--color-muted);
  font-size: 0.875rem;
}
.problem {
  color: var(--color-danger);
}
.panes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 480px), 1fr));
  gap: 12px;
  margin-top: 12px;
}
.pane {
  min-height: 360px;
  border: 1px solid var(--color-border);
}
.log {
  margin: 0;
  padding: 8px;
  height: 360px;
  overflow: auto;
  font-size: 0.8125rem;
  white-space: pre-wrap;
}
.placeholder {
  padding: 8px;
}
table {
  border-collapse: collapse;
  margin: 12px 0;
}
th,
td {
  border: 1px solid #ccc;
  padding: 4px 8px;
  text-align: left;
}
</style>
