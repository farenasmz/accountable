import { useEffect, useState } from "react";
import { applyTheme, loadTheme, otherTheme, saveTheme, type Theme } from "../lib/theme";
import { MoonIcon, SunIcon } from "./Icons";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(window.localStorage));
  useEffect(() => {
    applyTheme(document.documentElement, theme);
  }, [theme]);

  const next = otherTheme(theme);
  const choose = () => {
    saveTheme(window.localStorage, next);
    setTheme(next);
  };
  return (
    <button type="button" className="theme-toggle" onClick={choose} data-theme-now={theme}>
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      <span className="sr-only">{theme === "dark" ? "Dark" : "Light"} mode is on. </span>
      <span>Switch to {next} mode</span>
    </button>
  );
}
