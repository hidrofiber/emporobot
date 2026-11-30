export const THEME_STORAGE_KEY = "emporobot-theme";

export const THEME_CHOICES = ["system", "dark", "light"] as const;

export type ThemeChoice = (typeof THEME_CHOICES)[number];

export function parseThemeChoice(value: string | null | undefined): ThemeChoice {
  if (value === "dark" || value === "light" || value === "system") return value;
  return "system";
}

/** Attribute for `<html>`. System leaves it unset so CSS follows `prefers-color-scheme`. */
export function themeDataset(choice: ThemeChoice): "dark" | "light" | null {
  if (choice === "dark" || choice === "light") return choice;
  return null;
}

/**
 * Blocking inline script. It lives in the document (not a separate URL), so
 * static export and `basePath` do not change where it runs. Choice is read
 * only from localStorage — no cookie.
 */
export function themeInitScript(): string {
  const key = JSON.stringify(THEME_STORAGE_KEY);
  return `!function(){try{var v=localStorage.getItem(${key});var r=document.documentElement;if(v==="dark"||v==="light")r.setAttribute("data-theme",v);else r.removeAttribute("data-theme");var c=getComputedStyle(r).getPropertyValue("--color-bg-base").trim();var m=document.querySelector('meta[name="theme-color"]');if(m&&c)m.setAttribute("content",c);}catch(e){}}();`;
}

export function readStoredTheme(storage: {
  getItem(key: string): string | null;
  removeItem(key: string): void;
}): ThemeChoice {
  try {
    const stored = storage.getItem(THEME_STORAGE_KEY);
    if (stored === "system") {
      storage.removeItem(THEME_STORAGE_KEY);
      return "system";
    }
    return parseThemeChoice(stored);
  } catch {
    return "system";
  }
}

export function readThemeChoice(): ThemeChoice {
  return readStoredTheme(localStorage);
}

/** System stores nothing. Dark and light store that exact word. */
export function persistThemeChoice(
  storage: { setItem(key: string, value: string): void; removeItem(key: string): void },
  choice: ThemeChoice,
) {
  if (choice === "system") storage.removeItem(THEME_STORAGE_KEY);
  else storage.setItem(THEME_STORAGE_KEY, choice);
}

/** Next radio in the theme menu. Arrow keys wrap; Home and End jump. */
export function nextThemeIndex(index: number, key: string) {
  const last = THEME_CHOICES.length - 1;
  if (key === "Home") return 0;
  if (key === "End") return last;
  if (key === "ArrowDown" || key === "ArrowRight") return (index + 1) % THEME_CHOICES.length;
  if (key === "ArrowUp" || key === "ArrowLeft") return (index - 1 + THEME_CHOICES.length) % THEME_CHOICES.length;
  return null;
}

export function applyThemeChoice(choice: ThemeChoice) {
  const root = document.documentElement;
  const theme = themeDataset(choice);
  if (theme) root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
  const color = getComputedStyle(root).getPropertyValue("--color-bg-base").trim();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && color) meta.setAttribute("content", color);
}

export function writeThemeChoice(choice: ThemeChoice) {
  persistThemeChoice(localStorage, choice);
  applyThemeChoice(choice);
}
