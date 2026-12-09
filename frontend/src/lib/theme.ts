export type Theme = "light" | "dark";

/** The same key is used by the script in index.html, which sets the mode before the page first paints. */
export const THEME_KEY = "accountable-theme";

export function parseTheme(value: string | null): Theme {
  return value === "dark" ? "dark" : "light";
}

export function loadTheme(storage: Pick<Storage, "getItem">): Theme {
  try {
    return parseTheme(storage.getItem(THEME_KEY));
  } catch {
    return "light";
  }
}

export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  try {
    storage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked; the mode still applies until the page is closed
  }
}

/** Marks the page with its mode. The color scheme is set too, so the page canvas matches before the styles load. */
export function applyTheme(
  root: { dataset: Record<string, string | undefined>; style: { colorScheme: string } },
  theme: Theme,
): void {
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function otherTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}
