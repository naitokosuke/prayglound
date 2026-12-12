<script setup lang="ts" vapor>
// vapor 属性がないと Vize が VaporComponent として型付けしない
import { onMounted, shallowRef } from "vue";
import TerminalView from "../ui/TerminalView.vue";
import { useLab } from "./useLab.ts";

const lab = useLab();
const { phase, support, terminal, measurements, log } = lab;
const copied = shallowRef(false);

onMounted(() => {
  void lab.inspect();
});

const copyReport = async (): Promise<void> => {
  await navigator.clipboard.writeText(lab.report());
  copied.value = true;
};
</script>

<template>
  <main class="lab">
    <header>
      <h1>prayglound</h1>
      <p>ブラウザの中の Linux で、形式手法の道具を組み立てて動かす</p>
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
      <button type="button" :disabled="phase !== 'ready'" @click="lab.install"
      >2. TLA+ の環境を組み立てる</button>
      <button type="button" :disabled="phase !== 'ready'" @click="lab.checkDieHard"
      >3. DieHard を TLC で検査</button>
      <span class="phase">状態: {{ phase }}</span>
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
      <section aria-label="組み立てと検査の出力" class="pane">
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

  & button {
    min-height: 44px;
    padding: 0 14px;
  }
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
  border: 1px solid #ccc;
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
