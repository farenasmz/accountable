import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyTheme, loadTheme, otherTheme, parseTheme, saveTheme, THEME_KEY } from "./theme";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

const blockedStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("the saved light or dark mode", () => {
  it("is light until a choice is saved", () => {
    expect(loadTheme(fakeStorage())).toBe("light");
  });

  it("comes back as dark after dark was saved", () => {
    const storage = fakeStorage();
    saveTheme(storage, "dark");
    expect(loadTheme(storage)).toBe("dark");
  });

  it("comes back as light after switching back", () => {
    const storage = fakeStorage();
    saveTheme(storage, "dark");
    saveTheme(storage, "light");
    expect(loadTheme(storage)).toBe("light");
  });

  it("treats a value it does not know as light", () => {
    expect(loadTheme(fakeStorage({ [THEME_KEY]: "purple" }))).toBe("light");
    expect(parseTheme(null)).toBe("light");
  });

  it("stays light, without an error, when storage is blocked", () => {
    expect(loadTheme(blockedStorage)).toBe("light");
    expect(() => saveTheme(blockedStorage, "dark")).not.toThrow();
  });

  it("picks the other mode to switch to", () => {
    expect(otherTheme("light")).toBe("dark");
    expect(otherTheme("dark")).toBe("light");
  });

  it("marks the page with the mode and its color scheme", () => {
    const root = { dataset: {} as Record<string, string | undefined>, style: { colorScheme: "" } };
    applyTheme(root, "dark");
    expect(root.dataset.theme).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("is read under the same key by the script that runs before the first paint", () => {
    const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
    expect(html).toContain(`localStorage.getItem("${THEME_KEY}")`);
  });
});
