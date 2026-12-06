import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { isIndexablePath, PUBLIC_STATIC_PATHS } from "@/lib/indexing";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { CANONICAL_ORIGIN, canonicalUrl, languageAlternates } from "@/lib/site";

export const dynamic = "force-static";

/** Öffentliche Seiten, Kategorien und veröffentlichte Inserate. Die Shell /angebot bleibt draußen. */
export function sitemapCandidates() {
  return [
    ...PUBLIC_STATIC_PATHS,
    ...CATEGORY_ORDER.map((slug) => `/kategorie/${slug}`),
    ...publishedSeedListings().map((row) => `/angebot/${row.id}`),
  ];
}

export function publicSitemapPaths(candidates: readonly string[]) {
  return candidates.filter((path) => isIndexablePath(path));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = publicSitemapPaths(sitemapCandidates());
  const localized = routing.locales.flatMap((locale) =>
    paths.map((path) => ({
      url: canonicalUrl(locale, path),
      alternates: {
        languages: languageAlternates(path),
      },
    })),
  );

  return [
    {
      url: `${CANONICAL_ORIGIN}/`,
      alternates: {
        languages: languageAlternates(),
      },
    },
    ...localized,
  ];
}
