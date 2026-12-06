import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { isIndexableListing, isIndexablePath, isPagesExport, PUBLIC_STATIC_PATHS } from "@/lib/indexing";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { canonicalUrl, languageAlternates } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Öffentliche Seiten und Kategorien, nur mit Locale.
 * Beispielinserate fallen über isIndexableListing heraus. / leitet per 302 weiter und fehlt.
 */
export function sitemapCandidates() {
  return [
    ...PUBLIC_STATIC_PATHS,
    ...CATEGORY_ORDER.map((slug) => `/kategorie/${slug}`),
    ...publishedSeedListings()
      .filter((row) => isIndexableListing(row.id))
      .map((row) => `/angebot/${row.id}`),
  ];
}

export function publicSitemapPaths(candidates: readonly string[]) {
  return candidates.filter((path) => isIndexablePath(path));
}

export default function sitemap(): MetadataRoute.Sitemap {
  if (isPagesExport()) return [];
  const paths = publicSitemapPaths(sitemapCandidates());
  return routing.locales.flatMap((locale) =>
    paths.map((path) => ({
      url: canonicalUrl(locale, path),
      alternates: {
        languages: languageAlternates(path),
      },
    })),
  );
}
