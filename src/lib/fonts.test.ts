import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const source = readFileSync(path.join(process.cwd(), "src/lib/fonts.ts"), "utf8");

const PRELOADED = [
  "unbounded-latin-500-normal.woff2",
  "unbounded-latin-700-normal.woff2",
  "manrope-latin-400-normal.woff2",
  "manrope-latin-600-normal.woff2",
];

test("only the first-viewport latin cuts are preloaded", () => {
  const chunks = source.split("export const ").slice(1);
  const fonts = chunks.filter((chunk) => chunk.includes("localFont("));
  expect(fonts.length).toBeGreaterThan(0);
  const preloadedFiles: string[] = [];
  for (const chunk of fonts) {
    const name = chunk.slice(0, chunk.indexOf(" "));
    const flag = chunk.match(/preload:\s*(true|false)/)?.[1];
    expect(flag, name).toBeDefined();
    const files = [...chunk.matchAll(/fonts\/([^"]+\.woff2)/g)].map((match) => match[1] ?? "");
    if (name.endsWith("Ext") || name.endsWith("Rest") || name.startsWith("mono")) {
      expect(flag, name).toBe("false");
      expect(files.some((file) => file?.includes("latin-ext")), name).toBe(name.endsWith("Ext"));
    }
    if (flag === "true") {
      expect(name === "displayFont" || name === "bodyFont", name).toBe(true);
      expect(files.every((file) => file && !file.includes("latin-ext"))).toBe(true);
      preloadedFiles.push(...files);
    }
  }
  expect(preloadedFiles.sort()).toEqual([...PRELOADED].sort());
});

function fontPreloads(html: string) {
  return (html.match(/<link\b[^>]*>/gi) ?? []).filter(
    (tag) => /rel="preload"/i.test(tag) && /as="font"/i.test(tag),
  );
}

const home = path.join(process.cwd(), "out/de/index.html");

test.skipIf(!existsSync(home))("the built homepage preloads a handful of latin fonts", () => {
  const tags = fontPreloads(readFileSync(home, "utf8"));
  expect(tags).toHaveLength(4);
  const hrefs = tags.map((tag) => tag.match(/href="([^"]+)"/i)?.[1] ?? "");
  expect(hrefs.map((href) => href.match(/\/(manrope_latin_400|manrope_latin_600|unbounded_latin_500|unbounded_latin_700)_/)?.[1]).sort()).toEqual([
    "manrope_latin_400",
    "manrope_latin_600",
    "unbounded_latin_500",
    "unbounded_latin_700",
  ]);
  expect(hrefs.join("\n")).not.toMatch(/latin.ext|geist/i);
});
