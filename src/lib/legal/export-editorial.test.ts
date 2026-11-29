import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const PAGES = ["de", "en"].flatMap((locale) =>
  ["impressum", "datenschutz", "agb"].map((slug) => path.join("out", locale, slug, "index.html")),
);

const FORBIDDEN = [
  "Nicht veröffentlichen",
  "Do not publish",
  "liste-platzhalter.md",
  "technik-vorschlag-datenschutz.md",
  "supabase-pruefung.md",
  "Abschnitte sind markiert",
  "Sections are marked",
  "Vor jeder Veröffentlichung",
  "Before publishing, keep only",
  "⚖️",
  "PRÜFEN",
  "REVIEW",
];

const exportReady = PAGES.every((file) => existsSync(path.join(process.cwd(), file)));

test.skipIf(!exportReady)("built legal pages omit editorial notes", () => {
  for (const file of PAGES) {
    const html = readFileSync(path.join(process.cwd(), file), "utf8");
    for (const phrase of FORBIDDEN) {
      expect(html, `${file} contains ${phrase}`).not.toContain(phrase);
    }
    expect(html, file).toMatch(/Entwurf – noch nicht rechtlich geprüft|Draft – not yet legally reviewed/);
    expect(html, file).toContain('class="legal-mark"');
  }
});
