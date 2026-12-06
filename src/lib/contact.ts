import type { Locale } from "@/i18n/routing";

/** Öffentliche Support-Adresse von Emporobot. Keine Händleradresse. */
export const EMPOROBOT_SUPPORT_EMAIL = "support@emporobot.com";

export const CONTACT_EMAIL = EMPOROBOT_SUPPORT_EMAIL;

export type ContactSubject = "general" | "dsa";

export function contactSubject(value: string | null | undefined): ContactSubject {
  return value === "dsa" ? "dsa" : "general";
}

export function contactSubjectLabel(locale: Locale, subject: ContactSubject) {
  if (subject === "dsa") {
    return locale === "de" ? "Rechtswidrige Inhalte melden (DSA)" : "Report illegal content (DSA)";
  }
  return locale === "de" ? "Kontakt über emporobot.com" : "Contact via emporobot.com";
}

/** Kurze Beschriftung für das schmale Betreff-Menü. Die E-Mail behält den langen Betreff. */
export function contactSubjectMenuLabel(locale: Locale, subject: ContactSubject) {
  if (subject === "dsa") {
    return locale === "de" ? "Inhalte melden (DSA)" : "Report content (DSA)";
  }
  return locale === "de" ? "Allgemeine Nachricht" : "General message";
}

export function contactMailto(input: {
  locale: Locale;
  name: string;
  email: string;
  message: string;
  subject?: ContactSubject;
}) {
  const subject = contactSubjectLabel(input.locale, input.subject ?? "general");
  const body =
    input.locale === "de"
      ? `Name: ${input.name}\nE-Mail: ${input.email}\n\n${input.message}`
      : `Name: ${input.name}\nEmail: ${input.email}\n\n${input.message}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
