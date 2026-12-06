import type { Locale } from "@/i18n/routing";
import { REPORT_CATEGORIES, reportCategoryLabel, reportIssues, type ReportCategoryId, type ReportIssues } from "./validate";

export type PublicReportDraft = {
  contentRef: string;
  category: string;
  statement: string;
  name: string;
  email: string;
  goodFaith: boolean;
  companyWebsite: string;
};

export type PublicReportIssues = ReportIssues & { contentRef?: "missing" | "long" };

export type ValidPublicReport = {
  contentRef: string;
  category: ReportCategoryId;
  subject: string;
  statement: string;
  name: string;
  email: string;
  locale: Locale;
};

export function publicReportIssues(draft: PublicReportDraft): PublicReportIssues {
  const issues: PublicReportIssues = reportIssues(draft);
  const contentRef = draft.contentRef.trim();
  if (!contentRef) issues.contentRef = "missing";
  else if (contentRef.length > 500) issues.contentRef = "long";
  return issues;
}

export function validPublicReport(locale: Locale, draft: PublicReportDraft): ValidPublicReport | null {
  if (draft.companyWebsite.trim()) return null;
  if (Object.keys(publicReportIssues(draft)).length > 0) return null;
  const category = draft.category as ReportCategoryId;
  return {
    contentRef: draft.contentRef.trim(),
    category,
    subject: reportCategoryLabel(locale, category),
    statement: draft.statement.trim(),
    name: draft.name.trim(),
    email: draft.email.trim().toLowerCase(),
    locale,
  };
}

/** Eigenes Body-Limit für den Meldeweg. 4000 Zeichen Begründung plus die übrigen Felder passen hinein. Das Analytics-Limit bleibt 2048. */
export const PUBLIC_REPORT_BODY_BYTES = 16 * 1024;

export function acceptsJson(request: Request) {
  const media = (request.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  return media === "application/json";
}

export function publicReportCopy(locale: Locale) {
  if (locale === "de") {
    return {
      title: "Rechtswidrige Inhalte melden",
      lead: "Du kannst eine Meldung ohne Anmeldung senden. Emporobot prüft sie.",
      required: "Pflicht",
      optional: "freiwillig",
      contentRef: "Link oder Kennung des Inhalts",
      contentHint: "Zum Beispiel die Adresse des Inserats oder seine Kennung.",
      category: "Kategorie",
      choose: "Bitte wählen",
      statement: "Begründung",
      statementHint: "Höchstens 4000 Zeichen.",
      name: "Name",
      email: "E-Mail",
      identityHint: "Pflicht, außer bei der Kategorie Kindesmissbrauch. Dort sind Name und E-Mail freiwillig.",
      goodFaith: "Ich bestätige, dass die Angaben nach bestem Wissen richtig und vollständig sind.",
      submit: "Meldung senden",
      received: "Deine Meldung ist eingegangen.",
      referenceLead: "Die Vorgangsnummer lautet ",
      mailed: "Eine Eingangsbestätigung geht an die angegebene E-Mail-Adresse.",
      mailFailed: "Die Meldung ist gespeichert. Die Eingangsbestätigung konnte nicht gesendet werden.",
      failed: "Die Meldung konnte nicht gespeichert werden.",
      rate: "Es sind zu viele Meldungen in kurzer Zeit eingegangen. Bitte versuch es später erneut oder schreib an",
      unavailable: "Das Formular ist gerade nicht erreichbar.",
      contentMissing: "Bitte den Link oder die Kennung des Inhalts eintragen.",
      contentLong: "Der Link oder die Kennung ist zu lang.",
      categoryMissing: "Bitte eine Kategorie wählen.",
      statementMissing: "Bitte eine Begründung eintragen.",
      statementLong: "Die Begründung ist zu lang.",
      nameMissing: "Bitte einen Namen eintragen.",
      nameLong: "Der Name ist zu lang.",
      emailMissing: "Bitte eine E-Mail-Adresse eintragen.",
      emailInvalid: "Die E-Mail-Adresse ist nicht gültig.",
      faithMissing: "Bitte bestätige, dass die Angaben nach bestem Wissen richtig und vollständig sind.",
      mailtoLead: "Oder schreib an ",
    };
  }
  return {
    title: "Report illegal content",
    lead: "You can send a notice without signing in. Emporobot reviews it.",
    required: "Required",
    optional: "optional",
    contentRef: "Link or identifier of the content",
    contentHint: "For example the address of the listing or its identifier.",
    category: "Category",
    choose: "Please choose",
    statement: "Explanation",
    statementHint: "4000 characters at most.",
    name: "Name",
    email: "Email",
    identityHint: "Required, except for the category child sexual abuse. Name and email are optional there.",
    goodFaith: "I confirm that the information is accurate and complete to the best of my knowledge.",
    submit: "Send notice",
    received: "Your notice has been received.",
    referenceLead: "The reference number is ",
    mailed: "An acknowledgement will be sent to the email address you gave.",
    mailFailed: "The notice is stored. The acknowledgement could not be sent.",
    failed: "The notice could not be stored.",
    rate: "Too many notices were sent in a short time. Please try again later or email",
    unavailable: "The form is not reachable just now.",
    contentMissing: "Enter the link or identifier of the content.",
    contentLong: "The link or identifier is too long.",
    categoryMissing: "Choose a category.",
    statementMissing: "Enter an explanation.",
    statementLong: "The explanation is too long.",
    nameMissing: "Enter a name.",
    nameLong: "The name is too long.",
    emailMissing: "Enter an email address.",
    emailInvalid: "The email address is not valid.",
    faithMissing: "Please confirm that the information is accurate and complete to the best of your knowledge.",
    mailtoLead: "Or email ",
  };
}

export function publicCategoryOptions() {
  return REPORT_CATEGORIES;
}
