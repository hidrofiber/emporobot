import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();
const mockup = readFileSync(path.join(root, "src/styles/mockup.css"), "utf8");
const globals = readFileSync(path.join(root, "src/app/globals.css"), "utf8");
const header = readFileSync(path.join(root, "src/components/site-header.tsx"), "utf8");

/** Whether the header category control is shown, from the authored cascade. */
function headerCategoryVisible(width: number) {
  const blanketHide = /\.hdr-row>\.search \.search-cat\{display:\s*none\s*!important\}/.test(mockup);
  if (blanketHide) return false;
  if (width < 1152) return false;
  return /@media \(min-width: 1152px\) \{[\s\S]*?\.hdr-row > \.search\.hdr-search \.search-cat \{[\s\S]*?display:\s*flex;/.test(
    globals,
  );
}

test("the header category select is visible from 1152px and hidden below", () => {
  expect(mockup).not.toContain(".hdr-row>.search .search-cat{display:none !important}");
  expect(mockup).toContain("@media(max-width:1151px){.hdr-row>.search .search-cat{display:none}}");
  for (const width of [320, 375, 1024, 1151]) {
    expect(headerCategoryVisible(width), String(width)).toBe(false);
  }
  for (const width of [1152, 1280, 1440]) {
    expect(headerCategoryVisible(width), String(width)).toBe(true);
  }
});

test("the header category select keeps its name and submits kategorie", () => {
  expect(header).toContain('name="kategorie"');
  expect(header).toContain('className="search-cat"');
  expect(header).toContain('next.set("kategorie"');
});
