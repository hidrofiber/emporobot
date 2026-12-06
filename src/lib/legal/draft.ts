import type { Locale } from "@/i18n/routing";

export const LEGAL_SLUGS = ["impressum", "datenschutz", "agb"] as const;

export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const DRAFT_NOTICE: Record<Locale, string> = {
  de: "Entwurf – noch nicht rechtlich geprüft",
  en: "Draft – not yet legally reviewed",
};

/**
 * false: die Rechtstexte sind veröffentlicht, ohne Entwurfshinweis und indexierbar.
 * true setzt Hinweis und noindex wieder.
 */
export const LEGAL_DRAFT = false;

export const LEGAL_ROBOTS = LEGAL_DRAFT ? "noindex" : "index, follow";

export function isDraftLegalPath(path: string) {
  const normalized = path.replace(/\/$/, "") || "/";
  return LEGAL_DRAFT && LEGAL_SLUGS.some((slug) => normalized === `/${slug}`);
}
