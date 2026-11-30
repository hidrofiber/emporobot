import { sha256Hex } from "../analytics/hash";

/** Fassung, deren SHA-256 in waitlist.consent_text_sha256 landet. */
export const CONSENT_VERSION = "2026-11-30";

export const CONSENT_TEXT = {
  de: "Ich willige in die Verarbeitung meiner E-Mail-Adresse und meiner Sprache ein, damit Emporobot mich zum Start benachrichtigen kann. Hinweise stehen in der Datenschutzerklärung.",
  en: "I consent to the processing of my email address and my language so that Emporobot can notify me at launch. Details are in the privacy policy.",
} as const;

export type ConsentLocale = keyof typeof CONSENT_TEXT;

export function consentText(locale: ConsentLocale): string {
  return CONSENT_TEXT[locale];
}

export function consentTextSha256(locale: ConsentLocale): Promise<string> {
  return sha256Hex(CONSENT_TEXT[locale]);
}
