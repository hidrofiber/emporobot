import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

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

function token(block: string, name: string) {
  const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`missing ${name}`);
  return match[1];
}

test("the unavailable button uses full-opacity tertiary text above AA", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const rules = [...css.matchAll(/\.btn\.is-disabled\s*\{[^}]*\}/g)].map((match) => match[0]);
  const colorRule = rules.find((rule) => rule.includes("--color-text-tertiary"));
  expect(colorRule).toContain("opacity: 1");
  expect(colorRule).not.toMatch(/opacity:\s*0\.5/);
  expect(css).not.toMatch(/\.is-soon[^{]*\{[^}]*opacity:\s*0?\.[0-9]/);
  expect(css).not.toMatch(/\.soon-tag[^{]*\{[^}]*opacity:\s*0?\.[0-9]/);

  const tokens = readFileSync(path.join(process.cwd(), "src/styles/tokens.css"), "utf8");
  const darkStart = tokens.indexOf(":root,");
  const lightStart = tokens.indexOf('[data-theme="light"] {');
  const dark = tokens.slice(darkStart, lightStart);
  const light = tokens.slice(lightStart);
  const pairs = [
    [token(light, "--color-text-tertiary"), token(light, "--color-bg-elevated")],
    [token(light, "--color-text-tertiary"), token(light, "--color-bg-base")],
    [token(light, "--color-text-tertiary"), token(light, "--color-bg-raised")],
    [token(dark, "--color-text-tertiary"), token(dark, "--color-bg-elevated")],
    [token(dark, "--color-text-tertiary"), token(dark, "--color-bg-base")],
    [token(dark, "--color-text-tertiary"), token(dark, "--color-bg-subtle")],
  ];
  for (const [text, background] of pairs) {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  }
});

test("form and consent links stay accent underlines and the disabled waitlist button keeps a surface", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  expect(css).toContain(".form-card a:not(.btn),\n.waitlist-consent a {");
  expect(css).toMatch(/\.form-card a:not\(\.btn\),\s*\.waitlist-consent a\s*\{[^}]*color:\s*var\(--color-accent-text\)/);
  expect(css).toMatch(/\.form-card a:not\(\.btn\),\s*\.waitlist-consent a\s*\{[^}]*text-decoration:\s*underline/);
  expect(css).toMatch(/\.form-card a\[href\^="mailto:"\]\s*\{[^}]*overflow-wrap:\s*anywhere/);
  expect(css).toMatch(
    /\.waitlist \.btn\.is-disabled,\s*\.waitlist \.btn:disabled\s*\{[^}]*background:\s*var\(--color-bg-input\)/,
  );
  expect(css).toMatch(
    /\.waitlist \.btn\.is-disabled,\s*\.waitlist \.btn:disabled\s*\{[^}]*border-color:\s*var\(--color-border-strong\)/,
  );
});

test("the disabled waitlist button stays content-sized from 1024px", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const rule = ".waitlist .btn.is-disabled {\n    width: max-content;\n    min-width: 11rem;\n  }";
  const at = css.indexOf(rule);
  expect(at).toBeGreaterThan(css.indexOf(".waitlist .btn.is-disabled,\n.waitlist .btn:disabled {\n  width: 100%;"));
  const media = css.lastIndexOf("@media (min-width: 1024px)", at);
  expect(media).toBeGreaterThan(-1);
  expect(css.slice(media, at)).not.toContain("max-width:");
});

test("condition scale words can break inside their cell", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  expect(css).toMatch(/\.cond-scale span\s*\{[^}]*min-width:\s*0/);
  expect(css).toMatch(/\.cond-scale span\s*\{[^}]*overflow-wrap:\s*anywhere/);
  expect(css).toMatch(/\.cond-scale span\s*\{[^}]*hyphens:\s*auto/);
});
