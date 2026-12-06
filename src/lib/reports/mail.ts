import { headerSafe, type EnquiryMail } from "@/lib/enquiries/notify";
import { EMPOROBOT_SUPPORT_EMAIL } from "@/lib/contact";

const SUPPORT = EMPOROBOT_SUPPORT_EMAIL;

export type NoticeMeasure =
  | "listing_rejected"
  | "listing_hidden"
  | "listing_removed"
  | "account_restricted"
  | "account_suspended"
  | "report_closed";

export type NoticeMailInput = {
  from: string;
  to: string;
  locale: string;
  measure: NoticeMeasure;
  facts: string;
  legalBasis: string;
  basedOnReport: boolean;
  reference: string;
};

export function reportAckMail(input: { from: string; to: string; locale: string; reference: string }): EnquiryMail {
  const locale = input.locale === "en" ? "en" : "de";
  const reference = headerSafe(input.reference);
  if (locale === "en") {
    return {
      from: headerSafe(input.from),
      to: headerSafe(input.to),
      subject: headerSafe(`Notice received, reference ${reference}`),
      text: [
        "Hello,",
        "",
        "we have received your notice.",
        "",
        `Reference: ${reference}`,
        "",
        "A person reviews the notice. We do not decide notices by automated means.",
        "We will write to you when a decision has been made.",
        "",
        "Emporobot",
      ].join("\n"),
    };
  }
  return {
    from: headerSafe(input.from),
    to: headerSafe(input.to),
    subject: headerSafe(`Meldung eingegangen, Vorgangsnummer ${reference}`),
    text: [
      "Guten Tag,",
      "",
      "wir haben deine Meldung erhalten.",
      "",
      `Vorgangsnummer: ${reference}`,
      "",
      "Eine Person prüft die Meldung. Über Meldungen entscheiden wir nicht mit automatisierten Mitteln.",
      "Wir schreiben dir, sobald eine Entscheidung vorliegt.",
      "",
      "Emporobot",
    ].join("\n"),
  };
}

export function decisionMail(input: NoticeMailInput, audience: "reporter" | "user"): EnquiryMail {
  const locale = input.locale === "en" ? "en" : "de";
  const facts = cleanBody(input.facts);
  const basis = cleanBody(input.legalBasis);
  const reference = headerSafe(input.reference) || (locale === "de" ? "ohne Nummer" : "no number");
  const measure = measureLabel(locale, input.measure);
  const based = input.basedOnReport
    ? locale === "de"
      ? "Die Maßnahme beruht auf einer Meldung."
      : "The measure is based on a notice."
    : locale === "de"
      ? "Die Maßnahme beruht nicht auf einer Meldung."
      : "The measure is not based on a notice.";
  const automated =
    locale === "de"
      ? "Die Entscheidung wurde nicht mit automatisierten Mitteln getroffen."
      : "The decision was not taken by automated means.";
  const article17 =
    locale === "de"
      ? "Diese Mitteilung ist die Begründung der Maßnahme nach Artikel 17 DSA."
      : "This message is the statement of reasons for the measure under Article 17 of the DSA.";
  const complaint =
    locale === "de"
      ? `Du kannst innerhalb von sechs Monaten nach dieser Entscheidung kostenlos Beschwerde einlegen, per E-Mail an ${SUPPORT}. Das ist das interne Beschwerdeverfahren nach Artikel 20 DSA.`
      : `You may complain free of charge within six months of this decision by email to ${SUPPORT}. That is the internal complaint-handling system under Article 20 of the DSA.`;
  const article21 =
    locale === "de"
      ? "Du kannst dich an eine nach Artikel 21 DSA zugelassene außergerichtliche Streitbeilegungsstelle wenden. Die Europäische Kommission veröffentlicht eine Liste dieser Stellen. Der Weg zu den Gerichten bleibt offen."
      : "You may contact an out-of-court dispute settlement body certified under Article 21 of the DSA. The European Commission publishes a list of those bodies. You can still go to court.";
  const subject =
    locale === "de"
      ? audience === "reporter"
        ? `Entscheidung zu deiner Meldung ${reference}`
        : `Mitteilung zu einer Maßnahme, Vorgang ${reference}`
      : audience === "reporter"
        ? `Decision on your notice ${reference}`
        : `Notice of a measure, reference ${reference}`;
  const intro =
    locale === "de"
      ? audience === "reporter"
        ? "zu deiner Meldung teilen wir dir unsere Entscheidung mit."
        : "wir teilen dir die Gründe einer Maßnahme zu deinem Konto oder Inserat mit."
      : audience === "reporter"
        ? "this is our decision on your notice."
        : "we are telling you the reasons for a measure concerning your account or listing.";
  return {
    from: headerSafe(input.from),
    to: headerSafe(input.to),
    subject: headerSafe(subject),
    text: [
      locale === "de" ? "Guten Tag," : "Hello,",
      "",
      intro,
      "",
      `${locale === "de" ? "Vorgang" : "Reference"}: ${reference}`,
      `${locale === "de" ? "Maßnahme" : "Measure"}: ${measure}`,
      `${locale === "de" ? "Tatsachen und Umstände" : "Facts and circumstances"}: ${facts}`,
      based,
      automated,
      `${locale === "de" ? "Rechts- oder Vertragsgrundlage" : "Legal or contractual ground"}: ${basis}`,
      article17,
      "",
      complaint,
      article21,
      "",
      "Emporobot",
    ].join("\n"),
  };
}

export function measureLabel(locale: "de" | "en", measure: NoticeMeasure) {
  const labels: Record<NoticeMeasure, [string, string]> = {
    listing_rejected: ["Inserat abgelehnt", "Listing rejected"],
    listing_hidden: ["Inserat unsichtbar geschaltet", "Listing hidden"],
    listing_removed: ["Inserat entfernt", "Listing removed"],
    account_restricted: ["Konto eingeschränkt", "Account restricted"],
    account_suspended: ["Konto gesperrt", "Account suspended"],
    report_closed: ["Meldung abgeschlossen", "Notice closed"],
  };
  const pair = labels[measure];
  return locale === "de" ? pair[0] : pair[1];
}

function cleanBody(value: string) {
  return value.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\u0000/g, "").trim();
}

export function isNoticeMeasure(value: string): value is NoticeMeasure {
  return (
    value === "listing_rejected" ||
    value === "listing_hidden" ||
    value === "listing_removed" ||
    value === "account_restricted" ||
    value === "account_suspended" ||
    value === "report_closed"
  );
}
