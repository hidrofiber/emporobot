import vm from "node:vm";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import {
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  parseThemeChoice,
  themeDataset,
  themeInitScript,
} from "./theme";

function runScript(stored: string | null) {
  const script = themeInitScript();
  const attrs = new Map<string, string>();
  const meta = {
    content: "",
    setAttribute(name: string, value: string) {
      if (name === "content") this.content = value;
    },
  };
  const context = {
    localStorage: {
      getItem(key: string) {
        if (key !== THEME_STORAGE_KEY) return null;
        return stored;
      },
    },
    document: {
      documentElement: {
        setAttribute(name: string, value: string) {
          attrs.set(name, value);
        },
        removeAttribute(name: string) {
          attrs.delete(name);
        },
      },
      querySelector(selector: string) {
        return selector === 'meta[name="theme-color"]' ? meta : null;
      },
    },
    getComputedStyle() {
      const theme = attrs.get("data-theme");
      const color = theme === "light" ? "rgb(244, 246, 241)" : "rgb(11, 11, 10)";
      return { getPropertyValue: () => color };
    },
  };
  vm.runInNewContext(script, context);
  return { theme: attrs.get("data-theme") ?? null, meta: meta.content };
}

test("theme choice defaults to system and only accepts the three settings", () => {
  expect(THEME_CHOICES).toEqual(["system", "dark", "light"]);
  expect(parseThemeChoice(null)).toBe("system");
  expect(parseThemeChoice(undefined)).toBe("system");
  expect(parseThemeChoice("")).toBe("system");
  expect(parseThemeChoice("nope")).toBe("system");
  expect(parseThemeChoice("system")).toBe("system");
  expect(parseThemeChoice("dark")).toBe("dark");
  expect(parseThemeChoice("light")).toBe("light");
  expect(themeDataset("system")).toBeNull();
  expect(themeDataset("dark")).toBe("dark");
  expect(themeDataset("light")).toBe("light");
});

test("theme script stores nothing in a cookie and follows localStorage before paint", () => {
  const script = themeInitScript();
  expect(script).toContain("localStorage.getItem");
  expect(script).toContain(THEME_STORAGE_KEY);
  expect(script).toContain('setAttribute("data-theme"');
  expect(script).toContain("removeAttribute");
  expect(script.toLowerCase()).not.toContain("cookie");
  expect(script).not.toContain("fetch(");
  expect(script).not.toContain("http");
  expect(script).not.toMatch(/src\s*=/);

  expect(runScript(null).theme).toBeNull();
  expect(runScript("system").theme).toBeNull();
  expect(runScript("dark").theme).toBe("dark");
  expect(runScript("light").theme).toBe("light");
  expect(runScript("nope").theme).toBeNull();
  expect(runScript("light").meta).toBe("rgb(244, 246, 241)");
  expect(runScript("dark").meta).toBe("rgb(11, 11, 10)");
});

test("theme switcher offers system, dark and light and writes only localStorage", () => {
  const source = readFileSync(path.join(process.cwd(), "src/components/theme-switch.tsx"), "utf8");
  expect(source).toContain('role="radiogroup"');
  expect(source).toContain('role="radio"');
  expect(source).toContain("writeThemeChoice");
  expect(source).toContain("THEME_CHOICES");
  expect(source).not.toMatch(/document\.cookie|cookies\(\)/);
  for (const choice of THEME_CHOICES) {
    expect(source).toContain(`"theme.${choice}"`);
  }
});
