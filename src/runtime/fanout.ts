import type { OutputListener, Unsubscribe } from "../core/environment.ts";

/**
 * ReadableStream を読み続け、購読者に配る
 *
 * 読まないとゲストのプログラムが止まるので、購読者がいなくても読む。購読前の出力はためておき、最初の購読者に渡す
 */
export const fanout = (
  stream: ReadableStream<Uint8Array>,
): ((listener: OutputListener) => Unsubscribe) => {
  const listeners = new Set<OutputListener>();
  const pending: Uint8Array[] = [];
  const pump = async (): Promise<void> => {
    const reader = stream.getReader();
    for (;;) {
      // oxlint-disable-next-line no-await-in-loop -- 順に読むしかない
      const { done, value } = await reader.read();
      if (done) {
        return;
      }
      if (listeners.size === 0) {
        pending.push(value);
      } else {
        for (const listener of listeners) {
          listener(value);
        }
      }
    }
  };
  // セッションが切れるとストリームはエラーで終わる。そこで読むのをやめるだけでよい
  pump().catch((error: unknown) => {
    console.debug(error);
  });
  return (listener) => {
    listeners.add(listener);
    for (const chunk of pending.splice(0)) {
      listener(chunk);
    }
    return () => {
      listeners.delete(listener);
    };
  };
};
