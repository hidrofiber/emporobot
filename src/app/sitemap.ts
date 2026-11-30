import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Every marketplace and sample page is noindex. A sitemap must not advertise
 * pages that ask not to be indexed, so this list stays empty until a page is
 * actually indexable.
 */
const PATHS = [] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const site = getSiteUrl();

  return routing.locales.flatMap((locale) =>
    PATHS.map((path) => ({
      url: `${site}/${locale}${path}/`,
      alternates: {
        languages: {
          de: `${site}/de${path}/`,
          en: `${site}/en${path}/`,
          "x-default": `${site}/de${path}/`,
        },
      },
    })),
  );
}
