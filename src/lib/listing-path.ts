import { EXAMPLE_LISTING_ID, LISTING_UUID } from "@/lib/listing-redirects";

const SHORT_LENGTHS = [8, 12, 16, 32] as const;

/** Lesbarer Pfadteil: Titel-Slug plus kurze ID aus der UUID. */
export function slugifyListingTitle(title: string) {
  const folded = title
    .trim()
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
  const slug = folded
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || "inserat";
}

export function listingPublicSlug(title: string, id: string, taken?: ReadonlySet<string>) {
  const base = slugifyListingTitle(title);
  const compact = id.replace(/-/g, "").toLowerCase();
  for (const length of SHORT_LENGTHS) {
    const slug = `${base}-${compact.slice(0, length)}`;
    if (!taken?.has(slug)) return slug;
  }
  return `${base}-${compact}`;
}

export type PublicListingPath = { id: string; slug: string; path: string };

/** Stabile Slugs. Kollisionen verlängern die kurze ID. Beispiel-IDs bleiben außen. */
export function assignListingPaths(rows: readonly { id: string; title: string }[]): PublicListingPath[] {
  const used = new Set<string>();
  const sorted = [...rows].sort((left, right) => left.id.localeCompare(right.id));
  const paths: PublicListingPath[] = [];
  for (const row of sorted) {
    const id = row.id.trim().toLowerCase();
    if (!LISTING_UUID.test(id) || EXAMPLE_LISTING_ID.test(id)) continue;
    const slug = listingPublicSlug(row.title, id, used);
    used.add(slug);
    paths.push({ id, slug, path: `/angebot/${slug}` });
  }
  return paths;
}

/** Meta-Beschreibung nur aus dem öffentlichen Inseratstext. */
export function listingMetaDescription(description: string, title: string) {
  const flat = description.replace(/\s+/g, " ").trim();
  const source = flat || title.trim() || "Inserat";
  if (source.length <= 160) return source;
  const cut = source.slice(0, 157);
  const word = cut.replace(/\s+\S*$/, "").trimEnd();
  const text = word.length >= 40 ? word : cut.trimEnd();
  return `${text}…`;
}
