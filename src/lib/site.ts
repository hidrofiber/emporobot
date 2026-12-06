import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { INDEX_ROBOTS, isPagesExport, NOINDEX_ROBOTS, robotsForPath } from "@/lib/indexing";

/** Öffentliche kanonische Origin. Beide Builds zeigen hierhin, damit die Pages-Kopie nicht konkurriert. */
export const CANONICAL_ORIGIN = "https://emporobot.com";

export function getBasePath() {
  const value = process.env.NEXT_PUBLIC_BASE_PATH?.trim() ?? "";
  if (!value || value === "/") return "";
  return value.startsWith("/") ? value.replace(/\/$/, "") : `/${value.replace(/\/$/, "")}`;
}

export function canonicalUrl(locale: Locale, path = "") {
  const normalized = path.replace(/\/$/, "");
  const suffix = normalized === "" || normalized === "/" ? "" : normalized.startsWith("/") ? normalized : `/${normalized}`;
  return `${CANONICAL_ORIGIN}/${locale}${suffix}/`;
}

export function getOrigin() {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://emporobot.com").replace(/\/$/, "");
  const basePath = getBasePath();
  if (basePath && configured.endsWith(basePath)) {
    return configured.slice(0, -basePath.length);
  }
  return configured;
}

export function getSiteUrl() {
  return `${getOrigin()}${getBasePath()}`;
}

const SOCIAL_IMAGE_FILE = {
  de: { openGraph: "opengraph-image.png", twitter: "twitter-image.png" },
  en: { openGraph: "opengraph-image-en.png", twitter: "twitter-image-en.png" },
} as const;

const SOCIAL_IMAGE_ALT = {
  de: "Emporobot — Roboter kaufen und verkaufen. Neu und gebraucht.",
  en: "Emporobot — Buy and sell robots. New and used.",
} as const;

/** English homepage copy. Root `/` is the international entry, so it shares this card with `/en`. */
const ENTRY_TITLE = "Emporobot — Marketplace for new and used robots";
const ENTRY_DESCRIPTION = "Buy and sell robots. New and used. Worldwide, directly between buyers and sellers.";

export function socialImageUrls(locale: Locale = "de") {
  const site = getSiteUrl();
  const files = SOCIAL_IMAGE_FILE[locale];
  return {
    openGraph: `${site}/${files.openGraph}`,
    twitter: `${site}/${files.twitter}`,
  };
}

export function socialImages(locale: Locale) {
  const images = socialImageUrls(locale);
  const alt = SOCIAL_IMAGE_ALT[locale];
  return {
    openGraph: [{ url: images.openGraph, width: 1200, height: 630, alt }],
    twitter: [{ url: images.twitter, width: 1200, height: 630, alt }],
  };
}

export function notFoundMetadata() {
  const images = socialImages("de");
  return {
    metadataBase: new URL(getOrigin()),
    title: "Seite nicht gefunden",
    openGraph: {
      images: images.openGraph,
    },
    twitter: { card: "summary_large_image" as const, images: images.twitter },
    robots: NOINDEX_ROBOTS,
  };
}

/**
 * hreflang set for one path. `/` falls back to English worldwide, so
 * `x-default` is the English URL, not the German one.
 */
export function languageAlternates(path = "") {
  return {
    de: canonicalUrl("de", path),
    en: canonicalUrl("en", path),
    "x-default": canonicalUrl("en", path),
  };
}

/** Social card for the language chooser at `/`. */
export function entryMetadata(): Metadata {
  const images = socialImages("en");
  return {
    metadataBase: new URL(getOrigin()),
    applicationName: "Emporobot",
    title: ENTRY_TITLE,
    description: ENTRY_DESCRIPTION,
    openGraph: {
      title: ENTRY_TITLE,
      description: ENTRY_DESCRIPTION,
      url: `${CANONICAL_ORIGIN}/`,
      siteName: "Emporobot",
      locale: "en_US",
      alternateLocale: ["de_DE"],
      type: "website",
      images: images.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: ENTRY_TITLE,
      description: ENTRY_DESCRIPTION,
      images: images.twitter,
    },
    robots: isPagesExport() ? NOINDEX_ROBOTS : INDEX_ROBOTS,
    alternates: {
      canonical: `${CANONICAL_ORIGIN}/`,
      languages: languageAlternates(),
    },
  };
}

export function pageMetadata(options: {
  locale: Locale;
  title: string;
  description: string;
  path?: string;
  absoluteTitle?: boolean;
}): Metadata {
  const path = options.path ?? "";
  const images = socialImages(options.locale);
  const pageUrl = canonicalUrl(options.locale, path);

  return {
    metadataBase: new URL(getOrigin()),
    title: options.absoluteTitle ? { absolute: options.title } : options.title,
    description: options.description,
    alternates: {
      canonical: pageUrl,
      languages: languageAlternates(path),
    },
    openGraph: {
      title: options.title,
      description: options.description,
      url: pageUrl,
      siteName: "Emporobot",
      locale: options.locale === "de" ? "de_DE" : "en_US",
      alternateLocale: options.locale === "de" ? ["en_US"] : ["de_DE"],
      type: "website",
      images: images.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: options.title,
      description: options.description,
      images: images.twitter,
    },
    robots: robotsForPath(path),
  };
}
