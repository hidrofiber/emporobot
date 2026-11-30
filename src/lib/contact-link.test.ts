import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BilingualNotFound } from "@/components/bilingual-not-found";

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

test("the contact mailto link is styled outside Tailwind layers", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const start = css.indexOf('.form-card a[href^="mailto:"]');
  const rule = css.slice(start, css.indexOf("}", start) + 1);
  expect(rule).toContain("color: var(--color-accent-text)");
  expect(rule).toContain("text-decoration: underline");
  expect(rule).toContain("overflow-wrap: anywhere");
  expect(rule).not.toContain("word-break");
  expect(css.slice(0, start)).not.toMatch(/@layer[^{]*\{[^}]*$/);
  expect(css).toContain(".form-card.contact-card {\n  max-width: 42rem;\n}");
});

test("accent text on the contact card clears AA in light and dark", () => {
  const tokens = readFileSync(path.join(process.cwd(), "src/styles/tokens.css"), "utf8");
  const lightStart = tokens.indexOf('[data-theme="light"] {');
  const dark = tokens.slice(tokens.indexOf(":root,"), lightStart);
  const light = tokens.slice(lightStart);
  const pick = (block: string, name: string) => {
    const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!match?.[1]) throw new Error(`missing ${name}`);
    return match[1];
  };
  for (const block of [dark, light]) {
    const text = pick(block, "--color-accent-text");
    for (const background of ["--color-bg-base", "--color-bg-elevated"]) {
      expect(contrast(text, pick(block, background))).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("the IONOS 404 page is bilingual", () => {
  const html = renderToStaticMarkup(createElement(BilingualNotFound));
  expect(html).toContain("Seite nicht gefunden");
  expect(html).toContain("Dieser Pfad gehört nicht zum Marktplatz.");
  expect(html).toContain('lang="en"');
  expect(html).toContain("Page not found");
  expect(html).toContain("That path is not part of the marketplace.");
  expect(html).toContain('href="/de/"');
  expect(html).toContain('href="/en/"');
  const htaccess = readFileSync(path.join(process.cwd(), "deploy/ionos/.htaccess"), "utf8");
  expect(htaccess).toContain("ErrorDocument 404 /404.html");
});
