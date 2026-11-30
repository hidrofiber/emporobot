import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";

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

export function notFoundMetadata() {
  const images = socialImageUrls();
  return {
    metadataBase: new URL(getOrigin()),
    title: "Seite nicht gefunden",
    openGraph: {
      images: [{ url: images.openGraph, width: 1200, height: 630, alt: "Emporobot" }],
    },
    twitter: { card: "summary_large_image" as const, images: [images.twitter] },
  };
}

export function socialImageUrls() {
  const site = getSiteUrl();
  return {
    openGraph: `${site}/opengraph-image.png`,
    twitter: `${site}/twitter-image.png`,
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
  const images = socialImageUrls();
  const localized = (locale: Locale) => canonicalUrl(locale, path);
  const pageUrl = localized(options.locale);

  return {
    metadataBase: new URL(getOrigin()),
    title: options.absoluteTitle ? { absolute: options.title } : options.title,
    description: options.description,
    alternates: {
      canonical: pageUrl,
      languages: {
        de: localized("de"),
        en: localized("en"),
        "x-default": localized("de"),
      },
    },
    openGraph: {
      title: options.title,
      description: options.description,
      url: pageUrl,
      siteName: "Emporobot",
      locale: options.locale === "de" ? "de_DE" : "en_US",
      alternateLocale: options.locale === "de" ? ["en_US"] : ["de_DE"],
      type: "website",
      images: [{ url: images.openGraph, width: 1200, height: 630, alt: "Emporobot" }],
    },
    twitter: { card: "summary_large_image", images: [images.twitter] },
    robots: { index: false, follow: false },
  };
}
