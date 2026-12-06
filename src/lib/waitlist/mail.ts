import { actionLink } from "./links";

export type OutboundMail = {
  from: string;
  to: string;
  subject: string;
  text: string;
};

export function confirmationMail(input: {
  from: string;
  to: string;
  locale: "de" | "en";
  siteUrl: string;
  confirmToken: string;
  unsubscribeToken: string;
}): OutboundMail {
  const confirmUrl = actionLink(input.siteUrl, input.locale, "confirm", input.confirmToken);
  const unsubscribeUrl = actionLink(input.siteUrl, input.locale, "unsubscribe", input.unsubscribeToken);
  if (input.locale === "en") {
    return {
      from: input.from,
      to: input.to,
      subject: "Confirm your email for Emporobot",
      text: [
        "Please confirm your email address for the Emporobot waitlist.",
        "",
        `Confirm: ${confirmUrl}`,
        "",
        "If this was not you, you can delete the address now:",
        unsubscribeUrl,
        "",
        "Without confirmation we delete the entry after 7 days.",
      ].join("\n"),
    };
  }
  return {
    from: input.from,
    to: input.to,
    subject: "Bitte bestätige deine E-Mail für Emporobot",
    text: [
      "Bitte bestätige deine E-Mail-Adresse für die Emporobot-Warteliste.",
      "",
      `Bestätigen: ${confirmUrl}`,
      "",
      "Wenn du das nicht warst, kannst du die Adresse sofort löschen:",
      unsubscribeUrl,
      "",
      "Ohne Bestätigung löschen wir den Eintrag nach 7 Tagen.",
    ].join("\n"),
  };
}
