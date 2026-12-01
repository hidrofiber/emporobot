import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { isAdminSitemapCandidate } from "@/lib/admin/indexing";
import { isDraftLegalPath } from "@/lib/legal/content";
import { CANONICAL_ORIGIN } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Every marketplace and sample page is noindex. A sitemap must not advertise
 * pages that ask not to be indexed, so this list stays empty until a page is
 * actually indexable. Draft legal pages stay out even after that.
 */
const CANDIDATES = [] as const;

export function publicSitemapPaths(candidates: readonly string[]) {
  return candidates.filter((path) => !isDraftLegalPath(path) && !isAdminSitemapCandidate(path));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = publicSitemapPaths(CANDIDATES);

  return routing.locales.flatMap((locale) =>
    paths.map((path) => ({
      url: `${CANONICAL_ORIGIN}/${locale}${path}/`,
      alternates: {
        languages: {
          de: `${CANONICAL_ORIGIN}/de${path}/`,
          en: `${CANONICAL_ORIGIN}/en${path}/`,
          "x-default": `${CANONICAL_ORIGIN}/de${path}/`,
        },
      },
    })),
  );
}
