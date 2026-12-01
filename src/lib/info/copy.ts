import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import type { Locale } from "@/i18n/routing";
import { INFO_SLUGS, type InfoCatalog, type InfoPageCopy, type InfoSlug } from "./types";

function asCatalog(value: unknown, locale: string): InfoCatalog {
  const catalog = value as InfoCatalog;
  for (const slug of INFO_SLUGS) {
    const page = catalog[slug];
    if (!page?.title || !page.path || !Array.isArray(page.blocks)) {
      throw new Error(`info catalog ${locale} is missing ${slug}`);
    }
  }
  return catalog;
}

export const infoMessages: Record<Locale, InfoCatalog> = {
  de: asCatalog(de.info, "de"),
  en: asCatalog(en.info, "en"),
};

export function infoPage(locale: Locale, slug: InfoSlug): InfoPageCopy {
  return infoMessages[locale][slug];
}
