import vm from "node:vm";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import {
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  nextThemeIndex,
  parseThemeChoice,
  persistThemeChoice,
  readStoredTheme,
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

test("system removes the stored choice and arrow keys move the theme menu", () => {
  const writes: string[] = [];
  const storage = {
    setItem(key: string, value: string) {
      writes.push(`${key}=${value}`);
    },
    removeItem(key: string) {
      writes.push(`remove:${key}`);
    },
    getItem() {
      return "system";
    },
  };
  persistThemeChoice(storage, "dark");
  persistThemeChoice(storage, "system");
  expect(writes).toEqual([`${THEME_STORAGE_KEY}=dark`, `remove:${THEME_STORAGE_KEY}`]);
  expect(readStoredTheme(storage)).toBe("system");
  expect(writes).toContain(`remove:${THEME_STORAGE_KEY}`);
  expect(nextThemeIndex(0, "ArrowDown")).toBe(1);
  expect(nextThemeIndex(0, "ArrowRight")).toBe(1);
  expect(nextThemeIndex(0, "ArrowUp")).toBe(2);
  expect(nextThemeIndex(2, "ArrowDown")).toBe(0);
  expect(nextThemeIndex(1, "Home")).toBe(0);
  expect(nextThemeIndex(1, "End")).toBe(2);
  expect(nextThemeIndex(1, "Tab")).toBeNull();
});

test("the blocking theme script sits in the document head", () => {
  for (const file of [
    "src/app/(site)/[locale]/layout.tsx",
    "src/app/(entry)/layout.tsx",
    "src/app/global-not-found.tsx",
  ]) {
    const source = readFileSync(path.join(process.cwd(), file), "utf8");
    const head = source.slice(source.indexOf("<head>"), source.indexOf("</head>"));
    const body = source.slice(source.indexOf("<body"));
    expect(head).toContain("<ThemeBoot />");
    expect(body).not.toContain("<ThemeBoot />");
  }
});

test("theme switcher offers system, dark and light and writes only localStorage", () => {
  const source = readFileSync(path.join(process.cwd(), "src/components/theme-switch.tsx"), "utf8");
  expect(source).toContain('role="radiogroup"');
  expect(source).toContain('role="radio"');
  expect(source).toContain("writeThemeChoice");
  expect(source).toContain("nextThemeIndex");
  expect(source).toContain("focusin");
  expect(source).toContain("THEME_CHOICES");
  expect(source).not.toMatch(/document\.cookie|cookies\(\)/);
  for (const choice of THEME_CHOICES) {
    expect(source).toContain(`"theme.${choice}"`);
  }
});
