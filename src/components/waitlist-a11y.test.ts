import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

const root = process.cwd();

function source(file: string) {
  return readFileSync(path.join(root, file), "utf8");
}

function luminance(hex: string) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((start) => {
    const channel = Number.parseInt(value.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(foreground: string, background: string) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

test("the waitlist does not ask for a role", () => {
  const form = source("src/components/waitlist-form.tsx");
  expect(form).not.toContain("roleLabel");
  expect(form).not.toContain("WAITLIST_ROLES");
  expect(de.waitlist).not.toHaveProperty("roles");
  expect(en.waitlist).not.toHaveProperty("roles");
  expect(de.waitlist.errors).not.toHaveProperty("invalid_role");
  expect(en.waitlist.errors).not.toHaveProperty("invalid_role");
  expect(source("src/lib/waitlist/submit.ts")).not.toContain("role");
});

test("the consent mark is hidden until the box is checked", () => {
  const css = source("src/app/globals.css");
  expect(css).toMatch(/\.waitlist-consent svg\s*\{[^}]*display:\s*none/);
  expect(css).toMatch(/\.waitlist-consent input:checked \+ span svg\s*\{[^}]*display:\s*block/);
  expect(css).toMatch(/\.waitlist-consent svg\s*\{[^}]*color:\s*var\(--color-accent-ink\)/);
  expect(css).toMatch(/\.waitlist \.btn[\s\S]*min-height:\s*2\.75rem/);
});

test("the closed waitlist says it is not available yet", () => {
  expect(de.waitlist.note).toBe("Die Warteliste ist noch nicht verfügbar. Es werden keine Daten gespeichert.");
  expect(en.waitlist.note).toBe("The waitlist is not available yet. No data is stored.");
  expect(de.waitlist.note).not.toMatch(/Kürze|Demnächst/i);
  expect(en.waitlist.note).not.toMatch(/soon|coming/i);
});

test("the waitlist layout does not use the offer grid", () => {
  const form = source("src/components/waitlist-form.tsx");
  const css = source("src/app/globals.css");
  expect(form).not.toMatch(/className="[^"]*\bgrid\b/);
  expect(form).toContain('className="waitlist-card shape-card"');
  expect(form).toContain('className="waitlist-fields"');
  expect(form).toContain('className="waitlist-set"');
  expect(form).toContain('className={open ? "btn btn-primary shape-ctrl" : "btn is-disabled shape-ctrl"}');
  expect(form).not.toContain("opacity-60");
  expect(form).toContain('role="status"');
  expect(css).toMatch(/\.waitlist-fields\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  expect(css).toMatch(/\.waitlist-set\s*\{[^}]*min-width:\s*100%/);
  expect(css).toMatch(/\.waitlist \.btn\.is-disabled,\s*\.waitlist \.btn:disabled\s*\{[^}]*opacity:\s*1/);
  expect(css).toMatch(/\.btn\.btn-primary\s*\{[^}]*color:\s*var\(--color-accent-ink\)/);
});

test("the header sign-in entry is a real link and the menu keeps a visible focus style", () => {
  const controls = source("src/components/auth-controls.tsx");
  expect(controls).toContain('className="btn btn-ghost login"');
  expect(controls).toContain('href="/anmelden"');
  expect(controls).toContain('href="/registrieren"');
  expect(controls).not.toContain("loginUnavailable");
  expect(controls).not.toContain("loginGoogle");
  const css = source("src/app/globals.css");
  expect(css).toMatch(/\.mobile-panel \.btn:focus-visible\s*\{[^}]*box-shadow:\s*var\(--shadow-focus\)/);
  expect(css).toMatch(/@media \(min-width: 1280px\)[\s\S]*\.hdr \.btn-ghost\.login/);
  expect(css).toMatch(/@media \(max-width: 1279px\)[\s\S]*\.hdr \.btn-ghost\.login/);
});

test("accent ink on lime stays above AA in both themes", () => {
  const tokens = source("src/styles/tokens.css");
  const lightStart = tokens.indexOf('[data-theme="light"] {');
  const dark = tokens.slice(tokens.indexOf(":root,"), lightStart);
  const light = tokens.slice(lightStart);
  const color = (block: string, name: string) => {
    const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!match?.[1]) throw new Error(name);
    return match[1];
  };
  expect(contrast(color(dark, "--color-accent-ink"), color(dark, "--color-accent"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(color(light, "--color-accent-ink"), color(light, "--color-accent"))).toBeGreaterThanOrEqual(4.5);
});

test("narrow header search uses the short placeholder", () => {
  const css = source("src/app/globals.css");
  expect(css).toMatch(
    /@media \(max-width: 1151px\)[\s\S]*input:placeholder-shown::placeholder \{\s*color: transparent;[\s\S]*input:placeholder-shown \+ \.ph-short \{/,
  );
});
