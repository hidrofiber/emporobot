import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const PAGES = ["de", "en"].flatMap((locale) =>
  ["impressum", "datenschutz", "agb"].map((slug) => path.join("out", locale, slug, "index.html")),
);

const PHRASES = [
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
  "OPTIONAL",
  "NOCH OFFEN",
  "NOT YET DECIDED",
  "falls zutreffend",
  "falls vorhanden",
  "falls eingeführt",
  "if applicable",
  "if issued",
  "if available",
  "if introduced",
  "if enabled",
  "Choose the applicable",
  "erst einsetzen",
  "insert only",
  "Insert only",
  "Phase A",
  "Variante wählen",
  "Option A",
];

function newest(dir: string) {
  let latest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const stat = statSync(full);
    latest = Math.max(latest, stat.mtimeMs);
    if (entry.isDirectory()) latest = Math.max(latest, newest(full));
  }
  return latest;
}

function exportIsCurrent() {
  const root = process.cwd();
  const pages = PAGES.map((file) => path.join(root, file));
  if (!pages.every((file) => existsSync(file))) return false;
  const built = Math.min(...pages.map((file) => statSync(file).mtimeMs));
  const sources = Math.max(
    newest(path.join(root, "content", "legal")),
    statSync(path.join(root, "src", "lib", "legal", "render.tsx")).mtimeMs,
    statSync(path.join(root, "src", "lib", "legal", "route.tsx")).mtimeMs,
    statSync(path.join(root, "src", "components", "legal-article.tsx")).mtimeMs,
  );
  return built >= sources;
}

const current = exportIsCurrent();
const ci = process.env.CI === "true" || Boolean(process.env.GITHUB_ACTIONS);

test.skipIf(!ci && !current)("built legal pages omit editorial notes", () => {
  if (!current) {
    throw new Error("out/ is missing or older than the legal sources");
  }
  for (const file of PAGES) {
    const html = readFileSync(path.join(process.cwd(), file), "utf8");
    for (const phrase of PHRASES) {
      expect(html, `${file} contains ${phrase}`).not.toContain(phrase);
    }
    expect(html, file).not.toMatch(/\bVariante\b/);
    const marks = [...html.matchAll(/<mark class="legal-mark">([^<]*)<\/mark>/g)].map((match) => match[1]);
    expect(marks.length, file).toBeGreaterThan(0);
    for (const mark of marks) {
      expect(mark, `${file} ${mark}`).not.toContain("/");
    }
    expect(html, file).toMatch(/Entwurf – noch nicht rechtlich geprüft|Draft – not yet legally reviewed/);
    expect(html, file).toContain('class="legal-mark"');
  }
});
