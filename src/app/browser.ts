import { shallowRef } from "vue";

const RATIO_KEY = "prayglound:split";
const DEFAULT_RATIO = 0.5;
const FEEDBACK_MS = 1600;

export const useSplitRatio = () => {
  const ratio = shallowRef(Number(localStorage.getItem(RATIO_KEY) ?? "") || DEFAULT_RATIO);
  const resize = (next: number): void => {
    ratio.value = next;
    localStorage.setItem(RATIO_KEY, String(next));
  };
  return { ratio, resize };
};

export const useFlash = () => {
  const on = shallowRef(false);
  const flash = (): void => {
    on.value = true;
    setTimeout(() => {
      on.value = false;
    }, FEEDBACK_MS);
  };
  return { on, flash };
};

export const publishLink = async (url: string): Promise<void> => {
  history.replaceState(null, "", url);
  await navigator.clipboard.writeText(url).catch(() => {});
};

export const copyText = (text: string): Promise<void> => navigator.clipboard.writeText(text);

export const onGlobalKeydown = (listener: (event: KeyboardEvent) => void): (() => void) => {
  window.addEventListener("keydown", listener);
  return () => {
    window.removeEventListener("keydown", listener);
  };
};
