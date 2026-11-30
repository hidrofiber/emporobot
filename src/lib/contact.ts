import type { Locale } from "@/i18n/routing";

export const CONTACT_EMAIL = "support@emporobot.com";

export function contactMailto(input: { locale: Locale; name: string; email: string; message: string }) {
  const subject = input.locale === "de" ? "Kontakt über emporobot.com" : "Contact via emporobot.com";
  const body =
    input.locale === "de"
      ? `Name: ${input.name}\nE-Mail: ${input.email}\n\n${input.message}`
      : `Name: ${input.name}\nEmail: ${input.email}\n\n${input.message}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
