import { shallowRef, watchEffect } from "vue";

export type Theme = "system" | "light" | "dark";

const KEY = "prayglound:theme";
const ORDER: readonly Theme[] = ["system", "light", "dark"];

const isTheme = (value: string | null): value is Theme =>
  value === "system" || value === "light" || value === "dark";

const stored = (): Theme => {
  const value = localStorage.getItem(KEY);
  return isTheme(value) ? value : "system";
};

export const useTheme = () => {
  const theme = shallowRef<Theme>(stored());
  watchEffect(() => {
    if (theme.value === "system") {
      delete document.documentElement.dataset["theme"];
    } else {
      document.documentElement.dataset["theme"] = theme.value;
    }
    localStorage.setItem(KEY, theme.value);
  });
  const cycle = (): void => {
    theme.value = ORDER[(ORDER.indexOf(theme.value) + 1) % ORDER.length] ?? "system";
  };
  return { theme, cycle };
};
