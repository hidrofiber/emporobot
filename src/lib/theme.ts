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

export function readThemeChoice(): ThemeChoice {
  try {
    return parseThemeChoice(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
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
  localStorage.setItem(THEME_STORAGE_KEY, choice);
  applyThemeChoice(choice);
}
