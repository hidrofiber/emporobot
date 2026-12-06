import type { Locale } from "@/i18n/routing";

export const REPORT_CATEGORIES = [
  { id: "counterfeit", de: "Produktfälschung oder Betrug", en: "Counterfeit or fraud" },
  { id: "prohibited", de: "Verbotene oder gefährliche Güter", en: "Prohibited or dangerous goods" },
  { id: "ip", de: "Urheber- oder Markenrecht", en: "Copyright or trademark" },
  { id: "child_sexual_abuse", de: "Kindesmissbrauch", en: "Child sexual abuse" },
  { id: "product_safety", de: "Produktsicherheit", en: "Product safety" },
  { id: "other", de: "Sonstiges", en: "Other" },
] as const;

export type ReportCategoryId = (typeof REPORT_CATEGORIES)[number]["id"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ReportDraft = {
  category: string;
  statement: string;
  name: string;
  email: string;
  goodFaith: boolean;
};

export type ReportField = "category" | "statement" | "name" | "email" | "goodFaith";
export type ReportIssues = Partial<Record<ReportField, "missing" | "invalid" | "long">>;

export type ValidReport = {
  category: ReportCategoryId;
  subject: string;
  statement: string;
  name: string;
  email: string;
};

export function reportCategoryLabel(locale: Locale, id: ReportCategoryId) {
  const row = REPORT_CATEGORIES.find((item) => item.id === id);
  if (!row) return "";
  return locale === "de" ? row.de : row.en;
}

/** Name und E-Mail sind nur bei der Kategorie Kindesmissbrauch optional. */
export function reportIssues(draft: ReportDraft): ReportIssues {
  const issues: ReportIssues = {};
  const category = REPORT_CATEGORIES.some((item) => item.id === draft.category) ? draft.category : "";
  const statement = draft.statement.trim();
  const name = draft.name.trim();
  const email = draft.email.trim().toLowerCase();
  const identityOptional = category === "child_sexual_abuse";
  if (!category) issues.category = "missing";
  if (!statement) issues.statement = "missing";
  else if (statement.length > 4000) issues.statement = "long";
  if (!name) {
    if (!identityOptional) issues.name = "missing";
  } else if (name.length > 200) issues.name = "long";
  if (!email) {
    if (!identityOptional) issues.email = "missing";
  } else if (email.length > 254 || !EMAIL.test(email)) issues.email = "invalid";
  if (!draft.goodFaith) issues.goodFaith = "missing";
  return issues;
}

export function validReport(locale: Locale, draft: ReportDraft): ValidReport | null {
  if (Object.keys(reportIssues(draft)).length > 0) return null;
  const category = draft.category as ReportCategoryId;
  return {
    category,
    subject: reportCategoryLabel(locale, category),
    statement: draft.statement.trim(),
    name: draft.name.trim(),
    email: draft.email.trim().toLowerCase(),
  };
}

export type ReportArgs = {
  p_listing_id: string;
  p_subject: string;
  p_statement: string;
  p_reporter_name: string;
  p_reporter_email: string;
  p_good_faith: true;
  p_urgent: false;
  p_category: ReportCategoryId;
};

export function reportArgs(listingId: string, report: ValidReport): ReportArgs {
  return {
    p_listing_id: listingId,
    p_subject: report.subject,
    p_statement: report.statement,
    p_reporter_name: report.name,
    p_reporter_email: report.email,
    p_good_faith: true,
    p_urgent: false,
    p_category: report.category,
  };
}

export function reportReceived(locale: Locale, id: string) {
  return locale === "de"
    ? `Die Meldung ist unter der Vorgangsnummer ${id} eingegangen.`
    : `The report has been received under reference ${id}.`;
}

export function reportCopy(locale: Locale) {
  if (locale === "de") {
    return {
      open: "Inserat melden",
      title: "Inserat melden",
      lead: "Emporobot prüft die Meldung.",
      category: "Meldekategorie",
      choose: "Bitte wählen",
      statement: "Begründung",
      name: "Name",
      email: "E-Mail",
      emailHint: "Für eine Rückmeldung zum Stand der Meldung.",
      goodFaith:
        "Ich erkläre nach bestem Wissen und Gewissen, dass die Angaben in dieser Meldung zutreffend und vollständig sind (Art. 16 DSA).",
      submit: "Meldung senden",
      cancel: "Abbrechen",
      close: "Schließen",
      signIn: "Melde dich an, um die Meldung zu speichern.",
      signInLink: "Anmelden",
      contact: "Alternativ über das Kontaktformular melden",
      unavailable: "Noch nicht verfügbar",
      categoryMissing: "Bitte eine Meldekategorie wählen.",
      statementMissing: "Bitte eine Begründung eintragen.",
      statementLong: "Die Begründung ist zu lang.",
      nameMissing: "Bitte einen Namen eintragen.",
      nameLong: "Der Name ist zu lang.",
      emailMissing: "Bitte eine E-Mail-Adresse eintragen.",
      emailInvalid: "Die E-Mail-Adresse ist nicht gültig.",
      faithMissing: "Bitte die Erklärung guten Glaubens bestätigen.",
      failed: "Die Meldung konnte nicht gespeichert werden.",
    };
  }
  return {
    open: "Report listing",
    title: "Report listing",
    lead: "Emporobot reviews the report.",
    category: "Report category",
    choose: "Please choose",
    statement: "Reason",
    name: "Name",
    email: "Email",
    emailHint: "For a reply about the status of this report.",
    goodFaith:
      "I declare, in good faith, that the information in this report is accurate and complete (Article 16 DSA).",
    submit: "Send report",
    cancel: "Cancel",
    close: "Close",
    signIn: "Sign in to save the report.",
    signInLink: "Sign in",
    contact: "Or report it through the contact form",
    unavailable: "Not available yet",
    categoryMissing: "Choose a report category.",
    statementMissing: "Enter a reason.",
    statementLong: "The reason is too long.",
    nameMissing: "Enter a name.",
    nameLong: "The name is too long.",
    emailMissing: "Enter an email address.",
    emailInvalid: "The email address is not valid.",
    faithMissing: "Please confirm the good-faith declaration.",
    failed: "The report could not be saved.",
  };
}
