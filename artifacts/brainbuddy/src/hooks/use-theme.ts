import { useState, useEffect } from "react";

export type Theme = "lavender" | "mint" | "peach" | "sky" | "rose";

const THEME_KEY = "brainbuddy-theme";

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem(THEME_KEY) as Theme) || "lavender";
  });

  useEffect(() => {
    const root = document.documentElement;
    // Remove all theme classes
    root.classList.remove("theme-lavender", "theme-mint", "theme-peach", "theme-sky", "theme-rose");
    // Add current theme
    if (theme !== "lavender") {
      root.classList.add(`theme-${theme}`);
    }
  }, [theme]);

  const setTheme = (newTheme: Theme) => {
    localStorage.setItem(THEME_KEY, newTheme);
    setThemeState(newTheme);
  };

  return { theme, setTheme };
}
