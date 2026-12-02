import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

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

test("the short category label is in the markup before matchMedia runs", () => {
  expect(header).toContain("compactAll = true");
  expect(header).toContain("useState(true)");
  expect(header).toContain('market("allCategoriesShort")');
});

test("all categories links home with the locale prefix, and the header has no bare hash", () => {
  expect(header).toContain('href="/#kategorien"');
  expect(header).not.toMatch(/href=["']#/);
});

test("the header category select keeps its name and submits kategorie", () => {
  expect(header).toContain('name="kategorie"');
  expect(header).toContain('className="search-cat"');
  expect(header).toContain('next.set("kategorie"');
  expect(header).toContain('aria-label={market("searchSubmit")}');
});

test("the header field keeps 180px and swaps the placeholder at 300px", () => {
  expect(de.market.searchPlaceholderSelect).toBe("Roboter suchen");
  expect(en.market.searchPlaceholderSelect).toBe("Search robots");
  expect(de.market.searchPlaceholder).toBe("Roboter, Hersteller, Einsatz");
  expect(en.market.searchPlaceholder).toBe("Robot, maker, use");
  expect(header).toContain('market("searchPlaceholderSelect")');
  expect(globals).toContain("container-name: hdr-field");
  expect(globals).toContain("min-width: 180px");
  expect(globals).toMatch(
    /@container hdr-field \(min-width: 300px\)[\s\S]*input:placeholder-shown ~ \.ph-select \{\s*display: none;/,
  );
  expect(globals).toMatch(
    /@media \(max-width: 1279px\)[\s\S]*\.hdr-search \.search-go \.lbl \{\s*display: none;[\s\S]*\.hdr-search \.search-go svg \{\s*display: block;/,
  );
});
