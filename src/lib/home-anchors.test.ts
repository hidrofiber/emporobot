import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const root = process.cwd();

function source(file: string) {
  return readFileSync(path.join(root, file), "utf8");
}

function sectionOpen(file: string, id: string) {
  const match = source(file).match(new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>`));
  return match?.[0] ?? "";
}

test("live and marketplace home share one kategorien and one vertrauen anchor", () => {
  const page = source("src/app/(site)/[locale]/(public)/page.tsx");
  expect(page).toContain("isSupabaseConfigured() ? <LiveHome");
  expect(page).toContain(": <MarketplaceHome");

  for (const file of ["src/components/live-home.tsx", "src/components/marketplace-home.tsx"]) {
    const text = source(file);
    expect(text.match(/id="kategorien"/g), file).toHaveLength(1);
    expect(text.match(/id="vertrauen"/g), file).toHaveLength(1);
    expect(sectionOpen(file, "kategorien")).toBe(
      '<section className="section" id="kategorien" style={{ paddingTop: "var(--space-8)" }}>',
    );
    expect(sectionOpen(file, "vertrauen")).toBe('<section className="section" id="vertrauen">');
    expect(sectionOpen(file, "kategorien")).not.toContain("scroll-mt");
    expect(sectionOpen(file, "vertrauen")).not.toContain("scroll-mt");
  }
});
