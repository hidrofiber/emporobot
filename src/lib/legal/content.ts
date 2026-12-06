import { readFileSync } from "node:fs";
import path from "node:path";
import type { Locale } from "@/i18n/routing";
import { type LegalSlug } from "@/lib/legal/draft";

export { DRAFT_NOTICE, isDraftLegalPath, LEGAL_DRAFT, LEGAL_ROBOTS, LEGAL_SLUGS } from "@/lib/legal/draft";
export type { LegalSlug } from "@/lib/legal/draft";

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
