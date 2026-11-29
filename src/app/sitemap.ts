import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-static";

const PATHS = ["", "/impressum", "/datenschutz"] as const;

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
