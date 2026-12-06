import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BilingualNotFound } from "@/components/bilingual-not-found";
import { localeHref } from "@/lib/locale-preference";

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

test("checkbox and radio accent text clears AA in light and dark", () => {
  const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
  const mockup = readFileSync(path.join(process.cwd(), "src/styles/mockup.css"), "utf8");
  expect(css).toMatch(/input\[type="checkbox"\],\s*input\[type="radio"\]\s*\{[^}]*accent-color:\s*var\(--color-accent-text\)/);
  expect(mockup).toContain("input[type=checkbox],input[type=radio]{accent-color:var(--color-accent-text)}");
  const tokens = readFileSync(path.join(process.cwd(), "src/styles/tokens.css"), "utf8");
  const lightStart = tokens.indexOf('[data-theme="light"] {');
  const dark = tokens.slice(tokens.indexOf(":root,"), lightStart);
  const light = tokens.slice(lightStart, tokens.indexOf("@media (prefers-color-scheme: light)"));
  const pick = (block: string, name: string) => {
    const match = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!match?.[1]) throw new Error(`missing ${name}`);
    return match[1];
  };
  for (const block of [dark, light]) {
    const text = pick(block, "--color-accent-text");
    for (const background of ["--color-bg-base", "--color-bg-elevated", "--color-bg-input", "--color-bg-subtle"]) {
      expect(contrast(text, pick(block, background)), `${text} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  }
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
  expect(html).toContain(`href="${localeHref("de")}"`);
  expect(html).toContain(`href="${localeHref("en")}"`);
  const htaccess = readFileSync(path.join(process.cwd(), "deploy/ionos/.htaccess"), "utf8");
  expect(htaccess).toContain("ErrorDocument 404 /404.html");
});

test("404 homepage links follow the base path", () => {
  const previous = process.env.NEXT_PUBLIC_BASE_PATH;
  try {
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    let html = renderToStaticMarkup(createElement(BilingualNotFound));
    expect(html).toContain('href="/de/"');
    expect(html).toContain('href="/en/"');
    expect(html).not.toContain("/emporobot/");

    process.env.NEXT_PUBLIC_BASE_PATH = "/emporobot";
    html = renderToStaticMarkup(createElement(BilingualNotFound));
    expect(html).toContain('href="/emporobot/de/"');
    expect(html).toContain('href="/emporobot/en/"');
    expect(html).not.toContain('href="/de/"');
    expect(html).not.toContain('href="/en/"');
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = previous;
  }
});

test.skipIf(process.env.REQUIRE_PAGES_EXPORT !== "1")("the Pages export 404 stays inside /emporobot", () => {
  const html = readFileSync(path.join(process.cwd(), "out", "404.html"), "utf8");
  expect(html).toContain('href="/emporobot/de/"');
  expect(html).toContain('href="/emporobot/en/"');
  expect(html).toContain(">Zur Startseite</a>");
  expect(html).toContain(">Back to the homepage</a>");
  expect(html).not.toContain('href="/de/"');
  expect(html).not.toContain('href="/en/"');
});
