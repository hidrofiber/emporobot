import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const BINARY = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".woff", ".woff2", ".ttf", ".pdf"]);

/** Pfadpräfix des Pages-Builds. Die Domain emporobot.com zählt nicht. */
export function hasProjectPathPrefix(text: string) {
  return /\/emporobot(?!\.com\b)/.test(text);
}

function files(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...files(full));
    else found.push(full);
  }
  return found;
}

/**
 * Die Datenschutzerklärung nennt die Vorschau-Adresse ohne weiteren Pfad.
 * Das ist kein Asset-Präfix des Pages-Builds.
 */
export function withoutLegalPreviewMention(text: string) {
  return text.replace(/github\.io\/emporobot(?!\/)/g, "github.io/preview");
}

export function projectPathHits(root: string) {
  const hits: string[] = [];
  for (const file of files(root)) {
    if (BINARY.has(path.extname(file).toLowerCase())) continue;
    const text = withoutLegalPreviewMention(readFileSync(file, "utf8"));
    if (hasProjectPathPrefix(text)) hits.push(path.relative(root, file));
  }
  return hits;
}
