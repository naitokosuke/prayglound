// エディタの実装を選ぶ唯一の場所。Monaco などに替えるときは、src/ui/editor/<lib>/ に CodeEditor を実装し、ここの 1 行を替える
// 実装は数百 kB あるので、エディタを出すときに読み込む
import type { CreateEditor } from "../ui/editor/editor.ts";

export const createEditor: CreateEditor = async (host, commands) => {
  const { createCodeMirrorEditor } = await import("../ui/editor/codemirror/index.ts");
  return createCodeMirrorEditor(host, commands);
};
