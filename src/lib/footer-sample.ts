import { isSampleListing } from "@/lib/indexing";

/**
 * Hinweisleiste und Footer-Zusatz nur, solange der übergebene Katalog
 * mindestens ein Beispielinserat enthält. Sind nur echte Inserate da,
 * verschwinden beide von selbst.
 */
export function showSampleNotices(listings: readonly { id: string }[]) {
  return listings.some((row) => isSampleListing(row.id));
}
