import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const COMMENT = /<!--[\s\S]*?-->/g;
const TOKEN = /\[[^\[\]\n]+\](?!\()/g;

export type PlaceholderHit = {
  file: string;
  line: number;
  token: string;
};

function commentSpans(source: string) {
  const spans: Array<[number, number]> = [];
  for (const match of source.matchAll(COMMENT)) {
    const index = match.index ?? 0;
    spans.push([index, index + match[0].length]);
  }
  return spans;
}

function inside(spans: Array<[number, number]>, index: number) {
  return spans.some(([start, end]) => index >= start && index < end);
}

export function findPlaceholderHitsInSource(file: string, source: string): PlaceholderHit[] {
  const spans = commentSpans(source);
  const hits: PlaceholderHit[] = [];
  for (const match of source.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (inside(spans, index)) continue;
    const line = source.slice(0, index).split("\n").length;
    hits.push({ file, line, token: match[0] });
  }
  return hits;
}

export function findLegalPlaceholderHits(dir = path.join(process.cwd(), "content", "legal")) {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .flatMap((name) => findPlaceholderHitsInSource(name, readFileSync(path.join(dir, name), "utf8")));
}

export function formatPlaceholderReport(hits: PlaceholderHit[]) {
  if (hits.length === 0) return "Keine Platzhalter im sichtbaren Text von content/legal.";
  const lines = ["Offene Platzhalter im sichtbaren Text von content/legal:"];
  let current = "";
  for (const hit of hits) {
    if (hit.file !== current) {
      current = hit.file;
      lines.push("", hit.file);
    }
    lines.push(`  Zeile ${hit.line}: ${hit.token}`);
  }
  return lines.join("\n");
}
