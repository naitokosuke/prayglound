// 型エラーを 1 つ入れてある。実行すると bun --check が止め、何も表示しない
// count を数に直すと動く
const greet = (name: string, count: number): string =>
  `${name} さん、${String(count)} 回目のこんにちは`;

const count: number = "3";
console.log(greet("Bun", count));
