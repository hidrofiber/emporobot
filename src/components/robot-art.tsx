import { readFileSync } from "node:fs";
import path from "node:path";
import type { ArtId } from "@/lib/sample-catalog";

const cache = new Map<string, string>();
const IDS = ["bgx", "bdx", "rimx", "flx"] as const;

function load(art: ArtId) {
  const hit = cache.get(art);
  if (hit) return hit;
  const file = path.join(process.cwd(), "src/illustrations", `beispielbild-${art}.svg`);
  const text = readFileSync(file, "utf8");
  cache.set(art, text);
  return text;
}

export function illustrationMarkup(art: ArtId, idPrefix: string, options?: { fit?: "slice" | "meet" }) {
  const prefix = idPrefix.replace(/[^a-zA-Z0-9_-]/g, "");
  let svg = load(art);
  for (const id of IDS) {
    const next = `${prefix}-${id}`;
    svg = svg.replaceAll(`id="${id}"`, `id="${next}"`).replaceAll(`url(#${id})`, `url(#${next})`);
  }
  if (options?.fit === "meet") {
    svg = svg.replace('preserveAspectRatio="xMidYMid slice"', 'preserveAspectRatio="xMidYMid meet"');
  }
  return svg.replace('role="img" ', "").replace('aria-label="Beispielbild"', 'aria-hidden="true"');
}

export function RobotArt({
  art,
  idPrefix,
  fit = "slice",
}: {
  art: ArtId;
  idPrefix: string;
  fit?: "slice" | "meet";
}) {
  return (
    <span
      className="robot-art"
      dangerouslySetInnerHTML={{ __html: illustrationMarkup(art, idPrefix, { fit }) }}
    />
  );
}
