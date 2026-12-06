import type { Locale } from "@/i18n/routing";

/** Art. 246d § 1 Nr. 4 EGBGB, Nutzungsbedingungen Abschnitt 8. */
export const PRIVATE_SALE_NOTICE: Record<Locale, string> = {
  de: "Privatverkauf: Die besonderen Verbraucherrechte der EU, etwa das Widerrufsrecht, gelten für diesen Kauf nicht.",
  en: "Private sale: The special consumer rights of the EU, such as the right of withdrawal, do not apply to this purchase.",
};

export const PRIVATE_SALE_LINK: Record<Locale, string> = {
  de: "Nutzungsbedingungen, Abschnitt 8",
  en: "Terms of Use, Section 8",
};

/** PAngV: „zzgl. MwSt.“ nur gegenüber Unternehmern. */
export const BUSINESS_CUSTOMERS_NOTICE: Record<Locale, string> = {
  de: "Angebot nur für Unternehmer",
  en: "Business customers only",
};

export const PLUS_VAT_PRICE: Record<Locale, string> = {
  de: "zzgl. MwSt.",
  en: "plus VAT",
};

/** Anker der Überschrift „8. …“ in beiden Sprachfassungen. */
export const TERMS_SECTION_8 = "/agb#8";
