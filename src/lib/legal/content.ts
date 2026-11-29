import { readFileSync } from "node:fs";
import path from "node:path";
import type { Locale } from "@/i18n/routing";

export const LEGAL_SLUGS = ["impressum", "datenschutz", "agb"] as const;

export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const DRAFT_NOTICE: Record<Locale, string> = {
  de: "Entwurf – noch nicht rechtlich geprüft",
  en: "Draft – not yet legally reviewed",
};

export const LEGAL_ROBOTS = "noindex";

const FILES: Record<Locale, Record<LegalSlug, string>> = {
  de: {
    impressum: "impressum.md",
    datenschutz: "datenschutz.md",
    agb: "agb.md",
  },
  en: {
    impressum: "impressum.en.md",
    datenschutz: "datenschutz.en.md",
    agb: "agb.en.md",
  },
};

export function readLegalMarkdown(locale: Locale, slug: LegalSlug) {
  const file = path.join(process.cwd(), "content", "legal", FILES[locale][slug]);
  return readFileSync(file, "utf8");
}
