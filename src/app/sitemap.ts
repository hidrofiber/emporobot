import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { isIndexableListing, isIndexablePath, isPagesExport, PUBLIC_STATIC_PATHS } from "@/lib/indexing";
import { loadPublishedListings } from "@/lib/published-listings";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { canonicalUrl, languageAlternates } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Öffentliche Seiten, Kategorien und lesbare Pfade echter Inserate.
 * Beispielinserate fallen über isIndexableListing heraus. / leitet per 302 weiter und fehlt.
 * Der GitHub-Pages-Export liefert keine Sitemap.
 */
export function sitemapCandidates(listingPaths: readonly string[] = []) {
  return [
    ...PUBLIC_STATIC_PATHS,
    ...CATEGORY_ORDER.map((slug) => `/kategorie/${slug}`),
    ...publishedSeedListings()
      .filter((row) => isIndexableListing(row.id))
      .map((row) => `/angebot/${row.id}`),
    ...listingPaths,
  ];
}

export function publicSitemapPaths(candidates: readonly string[]) {
  return candidates.filter((path) => isIndexablePath(path));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isPagesExport()) return [];
  const listings = await loadPublishedListings();
  const paths = publicSitemapPaths(sitemapCandidates(listings.map((row) => row.path)));
  return routing.locales.flatMap((locale) =>
    paths.map((path) => ({
      url: canonicalUrl(locale, path),
      alternates: {
        languages: languageAlternates(path),
      },
    })),
  );
}
