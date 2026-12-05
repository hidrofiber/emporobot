import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LegalArticle } from "@/components/legal-article";
import { routing, type Locale } from "@/i18n/routing";
import { DRAFT_NOTICE, LEGAL_DRAFT, LEGAL_ROBOTS, LEGAL_SLUGS, readLegalMarkdown } from "@/lib/legal/content";
import { findLegalPlaceholderHits } from "@/lib/legal/placeholders";
import { stripEditorial } from "@/lib/legal/render";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

function renderPage(locale: Locale, slug: (typeof LEGAL_SLUGS)[number]) {
  const markdown = readLegalMarkdown(locale, slug);
  const html = renderToStaticMarkup(
    createElement(LegalArticle, {
      markdown,
      draftNotice: LEGAL_DRAFT ? DRAFT_NOTICE[locale] : undefined,
      locale,
      renderLink: (href: string, children: ReactNode) => createElement("a", { href }, children),
    }),
  );
  return { markdown, html };
}

test("draft notices name the text as not yet legally reviewed", () => {
  expect(DRAFT_NOTICE.de).toBe("Entwurf – noch nicht rechtlich geprüft");
  expect(DRAFT_NOTICE.en).toBe("Draft – not yet legally reviewed");
  expect(LEGAL_ROBOTS).toBe(LEGAL_DRAFT ? "noindex" : "index, follow");
});

const EDITORIAL = [
  "Nicht veröffentlichen",
  "Do not publish",
  "liste-platzhalter.md",
  "technik-vorschlag-datenschutz.md",
  "supabase-pruefung.md",
  "Abschnitte sind markiert",
  "Sections are marked",
  "Vor jeder Veröffentlichung",
  "Before publishing, keep only",
  "⚖️",
  "PRÜFEN",
  "REVIEW",
  "OPTIONAL",
  "NOCH OFFEN",
  "NOT YET DECIDED",
  "falls zutreffend",
  "falls vorhanden",
  "falls eingeführt",
  "if applicable",
  "if issued",
  "if available",
  "if introduced",
  "if enabled",
  "Choose the applicable",
  "erst einsetzen",
  "insert only",
  "Insert only",
  "Phase A",
  "Variante wählen",
  "Option A",
];

test("legal pages show the draft notice and no management wording", () => {
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      const { markdown, html } = renderPage(locale, slug);
      if (LEGAL_DRAFT) expect(html, `${locale}/${slug}`).toContain(DRAFT_NOTICE[locale]);
      else expect(html, `${locale}/${slug}`).not.toContain(DRAFT_NOTICE[locale]);
      expect(markdown, `${locale}/${slug}`).not.toMatch(/Geschäftsführ/i);
      expect(markdown, `${locale}/${slug}`).not.toMatch(/management/i);
      expect(html, `${locale}/${slug}`).not.toMatch(/Geschäftsführ/i);
      expect(html, `${locale}/${slug}`).not.toMatch(/management/i);
      expect(html, `${locale}/${slug}`).not.toContain('class="legal-mark"');
      for (const phrase of EDITORIAL) {
        expect(html, `${locale}/${slug} shows ${phrase}`).not.toContain(phrase);
      }
      expect(html, `${locale}/${slug}`).not.toMatch(/\bVariante\b/);
      expect([...html.matchAll(/<mark class="legal-mark">([^<]*)<\/mark>/g)], `${locale}/${slug}`).toEqual([]);
    }
  }
});

test("published legal markdown has no editorial notes", () => {
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      const markdown = readLegalMarkdown(locale, slug);
      for (const phrase of EDITORIAL) {
        expect(markdown, `${locale}/${slug} ${phrase}`).not.toContain(phrase);
      }
      expect(markdown, `${locale}/${slug}`).not.toMatch(/Entwurf v\d|Draft v\d/);
      expect(markdown, `${locale}/${slug}`).not.toContain("## 11. Anmeldung mit Google (Social Login)");
      expect(markdown, `${locale}/${slug}`).not.toContain("## 14a. Partner");
    }
  }
});

test("the imprint shows the operator, the postal address and the small-business note", () => {
  const deImprint = renderPage("de", "impressum").html;
  const enImprint = renderPage("en", "impressum").html;
  expect(deImprint).toContain("<strong>Hidro Youssef</strong><br/>Einzelunternehmer");
  expect(enImprint).toContain("<strong>Hidro Youssef</strong><br/>Sole proprietor (Einzelunternehmer)");
  expect(deImprint).toContain("Waldburgstr. 32<br/>53177 Bonn<br/>Deutschland");
  expect(enImprint).toContain("Waldburgstr. 32<br/>53177 Bonn<br/>Germany");
  expect(deImprint).toContain('href="mailto:support@emporobot.com">support@emporobot.com</a><br/>');
  expect(deImprint).toContain('href="/kontakt">Kontaktformular</a>');
  expect(deImprint).not.toContain("Telefon:");
  expect(deImprint).not.toContain("[E-MAIL-ADRESSE]");
  expect(deImprint).not.toContain("[STRASSE UND HAUSNUMMER]");
  expect(deImprint).not.toContain("[PLZ]");
  expect(deImprint).not.toContain("[USt-IdNr");
  expect(deImprint).not.toContain("MStV");
  expect(deImprint).toContain(
    "Kleinunternehmer gemäß § 19 UStG, daher wird keine Umsatzsteuer ausgewiesen. Eine Umsatzsteuer-Identifikationsnummer ist nicht vorhanden.",
  );
  expect(enImprint).toContain('href="mailto:support@emporobot.com">support@emporobot.com</a><br/>');
  expect(enImprint).toContain('href="/kontakt">Contact form</a>');
  expect(enImprint).not.toContain("Phone:");
  expect(enImprint).not.toContain("[EMAIL ADDRESS]");
  expect(enImprint).not.toContain("[STREET AND NUMBER]");
  expect(enImprint).not.toContain("[POSTCODE]");
  expect(enImprint).not.toContain("[VAT ID");
  expect(enImprint).not.toContain("MStV");
  expect(enImprint).toContain(
    "Small business owner within the meaning of Section 19 of the German VAT Act (UStG); therefore no VAT is charged. There is no VAT identification number.",
  );
});

test("the confirmed address is on all six legal pages and no visible placeholders remain", () => {
  expect(findLegalPlaceholderHits()).toEqual([]);
  const block = {
    de: "Waldburgstr. 32<br/>53177 Bonn<br/>Deutschland",
    en: "Waldburgstr. 32<br/>53177 Bonn<br/>Germany",
  } as const;
  const line = {
    de: "Waldburgstr. 32, 53177 Bonn, Deutschland",
    en: "Waldburgstr. 32, 53177 Bonn, Germany",
  } as const;
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      const { html } = renderPage(locale, slug);
      const label = `${locale}/${slug}`;
      expect(html, label).toContain("Hidro Youssef");
      expect(html, label).toContain(slug === "agb" ? line[locale] : block[locale]);
      expect(html, label).not.toContain('class="legal-mark"');
      expect(html, label).not.toMatch(/\[[^\[\]]+\]/);
      expect(html, label).not.toMatch(/Telefon:|Phone:/);
    }
  }
});

test("privacy and terms match the published texts", () => {
  const dePrivacy = renderPage("de", "datenschutz").html;
  const enPrivacy = renderPage("en", "datenschutz").html;
  const deTerms = renderPage("de", "agb").html;
  const enTerms = renderPage("en", "agb").html;

  expect(readLegalMarkdown("de", "datenschutz")).not.toMatch(/Entwurf v\d/);
  expect(dePrivacy).toContain("Hidro Youssef<br/>Einzelunternehmer<br/>");
  expect(dePrivacy).toContain('E-Mail: <a href="mailto:support@emporobot.com">support@emporobot.com</a>');
  expect(dePrivacy).not.toContain("Telefon:");
  expect(dePrivacy).toContain("Stand: 05.12.2026");
  expect(dePrivacy).toContain("IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Deutschland");
  expect(enPrivacy).toContain("Hidro Youssef<br/>Sole proprietor (Einzelunternehmer)<br/>");
  expect(enPrivacy).toContain('Email: <a href="mailto:support@emporobot.com">support@emporobot.com</a>');
  expect(enPrivacy).not.toContain("Phone:");
  expect(enPrivacy).toContain("As of 5 December 2026");
  expect(enPrivacy).toContain("IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany");
  expect(dePrivacy).toContain("Supabase");
  expect(dePrivacy).toContain("Anmeldung mit Google");
  expect(dePrivacy).toContain("7 Tage");
  expect(dePrivacy).toContain("emporobot-theme");
  expect(dePrivacy).toContain("Suche und Filter");
  expect(dePrivacy).toContain("keine Zahlungsdaten");
  expect(dePrivacy).toContain("sb-nnejmawswuyllkzdxnik-auth-token");
  expect(dePrivacy).toContain('tabindex="0"');
  expect(dePrivacy).toContain('role="region"');
  expect(dePrivacy).toContain('aria-label="6. Speicherung auf Ihrem Endgerät (§ 25 TDDDG). Tabelle, seitwärts scrollbar"');
  expect(dePrivacy).toContain('aria-label="19. Speicherdauer im Überblick. Tabelle, seitwärts scrollbar"');
  expect(dePrivacy).toContain("Seitwärts scrollen");
  expect(enPrivacy).toContain('aria-label="6. Storage on your device (Section 25 TDDDG). Table, scroll sideways"');
  expect(enPrivacy).toContain('aria-label="19. Retention at a glance. Table, scroll sideways"');
  expect(enPrivacy).toContain("Scroll sideways");
  expect(enPrivacy).toContain("Supabase");
  expect(enPrivacy).toContain("7 days");
  expect(enPrivacy).toContain("emporobot-theme");
  expect(enPrivacy).toContain("sb-nnejmawswuyllkzdxnik-auth-token-code-verifier");
  expect(dePrivacy).not.toContain("Partner- und Händlerangebote gibt es derzeit noch nicht");
  expect(enPrivacy).not.toContain("Draft v4");

  expect(deTerms).toContain('id="8"');
  expect(enTerms).toContain('id="8"');
  expect(deTerms).toContain("8. Hinweise für Käufer und Verbraucher");
  expect(enTerms).toContain("8. Information for buyers and consumers");
  expect(deTerms).toContain("gelten die besonderen Verbraucherschutzrechte der EU, etwa das Widerrufsrecht, für diesen Vertrag");
  expect(enTerms).toContain("the special EU consumer protection rights, such as the right of withdrawal, do");
  expect(enTerms).toContain('href="/datenschutz"');
  expect(enTerms).not.toContain("/en/privacy");
  expect(deTerms).toContain('href="/datenschutz"');
  expect(deTerms).not.toContain("14a. Partner- und Händlerangebote");
  expect(enTerms).not.toContain("14a. Partner and merchant offers");
});

// Partner-, Händler-, Merchant-, Dealer- und Affiliate-Angebote dürfen nicht als laufendes
// Angebot im Präsens stehen. Eine Einschränkung gilt nur in dem Satz, der sie enthält.
// Ein „derzeit nicht“ im selben Abschnitt gibt spätere Sätze nicht frei. HTML-Kommentare
// und Überschriften sind nicht der veröffentlichte Satz.
const OFFER_TOPIC = /partner|händler|merchant|dealer|affiliate/;
const OFFER_NOUN = /angebot|offer/;
const OFFER_LIMIT = [
  "sofern",
  "künftig",
  "derzeit nicht",
  "gibt es derzeit noch nicht",
  "keine",
  "if",
  "in the future",
  "currently",
  "no",
  "not",
  "not currently",
  "currently not",
  "do not exist",
];

function sentenceLimited(text: string) {
  const lower = text.toLowerCase();
  return OFFER_LIMIT.some((word) =>
    word.includes(" ") || word === "künftig" ? lower.includes(word) : new RegExp(`\\b${word}\\b`, "i").test(text),
  );
}

/** Sätze, die ein solches Angebot nennen und im selben Satz keine Einschränkung haben. */
function unrestrictedOfferSentences(markdown: string) {
  const lines = stripEditorial(markdown).split("\n");
  const found: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^\|?\s*:?-{3,}/.test(line) || /^#{1,6}\s/.test(line)) continue;
    const parts = line
      .replace(/\b(bzw|Art|Abs|Nr|No|Dr|Inc|eg|ie)\./gi, (match) => match.replace(".", "§"))
      .replace(/z\. B\./g, "z§ B§")
      .split(/(?<=[.!?])\s+/)
      .map((part) => part.replace(/§/g, ".").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    for (const text of parts) {
      const lower = text.toLowerCase();
      if (!OFFER_TOPIC.test(lower) || !OFFER_NOUN.test(lower)) continue;
      if (!sentenceLimited(text)) found.push(text);
    }
  }
  return found;
}

test("partner and merchant offers are not described as a current service", () => {
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      expect(unrestrictedOfferSentences(readLegalMarkdown(locale, slug)), `${locale}/${slug}`).toEqual([]);
    }
  }
  expect(readLegalMarkdown("de", "datenschutz")).not.toContain("Sofern künftig Partnerangebote angezeigt werden");
  expect(readLegalMarkdown("en", "datenschutz")).not.toContain("If partner offers are displayed in the future");
  expect(readLegalMarkdown("de", "agb")).toContain(
    "Wir verbreiten Inserate nicht über andere Kanäle oder Partnerprogramme.",
  );
  expect(readLegalMarkdown("en", "agb")).toContain(
    "We do not distribute listings through other channels or affiliate programmes.",
  );
  expect(readLegalMarkdown("en", "datenschutz")).toContain("IONOS SE");
});

test("offer-claim bypasses stay visible when the limiter is not in the same sentence", () => {
  const bypasses = [
    "## Angebote",
    "Derzeit nicht verfügbar. Partner and merchant offers are not currently displayed.",
    "Merchant offers are listed on the homepage.",
    "Affiliate-Angebote sind im Katalog sichtbar.",
    "Dealer offers are available now.",
    "Händlerangebote stehen online.",
    "Partnerangebote werden im Shop gezeigt.",
    "Sofern künftig Partnerangebote erscheinen, kennzeichnen wir sie.",
    "If partner offers are displayed in the future, they are labelled.",
  ].join("\n");
  const claims = unrestrictedOfferSentences(bypasses);
  expect(claims).toEqual([
    "Merchant offers are listed on the homepage.",
    "Affiliate-Angebote sind im Katalog sichtbar.",
    "Dealer offers are available now.",
    "Händlerangebote stehen online.",
    "Partnerangebote werden im Shop gezeigt.",
  ]);
});

test("rendered headings and tables match the drafts", () => {
  for (const locale of routing.locales) {
    for (const slug of LEGAL_SLUGS) {
      const { html } = renderPage(locale, slug);
      const visible = stripEditorial(readLegalMarkdown(locale, slug));
      const headings = visible.split("\n").filter((line) => /^#{1,4}\s+/.test(line)).length;
      const tables = visible.split("\n").filter((line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)).length;
      expect(html.match(/<h[1-4]\b/g)?.length ?? 0, `${locale}/${slug} headings`).toBe(headings);
      expect(html.match(/<table\b/g)?.length ?? 0, `${locale}/${slug} tables`).toBe(tables);
    }
  }
});

test("english waitlist placeholder uses a company domain", () => {
  expect(de.waitlist.emailPlaceholder).toBe("name@firma.de");
  expect(en.waitlist.emailPlaceholder).toBe("name@company.com");
  expect(JSON.stringify(de)).not.toMatch(/Geschäftsführ/);
  expect(JSON.stringify(en)).not.toMatch(/management/i);
});

function sectionHtml(html: string, heading: string) {
  const token = `${heading}</h`;
  const at = html.indexOf(token);
  expect(at, heading).toBeGreaterThan(-1);
  const after = html.slice(at + token.length);
  const next = after.search(/<h[1-4]\b/);
  return next === -1 ? after : after.slice(0, next);
}

const TRANSFER_PROMISE =
  /Standardvertragsklauseln|standard contractual clauses|\bSCCs?\b|Data Privacy Framework|\bDPF\b/i;

test("privacy policy describes Google login, Supabase in Frankfurt, the seven-day session and the waitlist", () => {
  const dePrivacy = readLegalMarkdown("de", "datenschutz");
  const enPrivacy = readLegalMarkdown("en", "datenschutz");
  const deHtml = renderPage("de", "datenschutz").html;
  const enHtml = renderPage("en", "datenschutz").html;

  expect(dePrivacy).toContain("## 15. Anmeldung mit Google");
  expect(dePrivacy).toContain("Google Ireland Limited");
  expect(dePrivacy).toContain("Supabase Pte. Ltd.");
  expect(dePrivacy).toContain("Frankfurt am Main");
  expect(dePrivacy).toContain("eu-central-1");
  expect(dePrivacy).toContain("höchstens 7 Tage");
  expect(dePrivacy).toContain("## 9. Warteliste");
  expect(dePrivacy).not.toContain("[SMTP-ANBIETER]");
  expect(dePrivacy).not.toContain("[DATENSCHUTZ-E-MAIL]");

  expect(enPrivacy).toContain("## 15. Sign-in with Google");
  expect(enPrivacy).toContain("Google Ireland Limited");
  expect(enPrivacy).toContain("Supabase Pte. Ltd.");
  expect(enPrivacy).toContain("Frankfurt am Main");
  expect(enPrivacy).toContain("eu-central-1");
  expect(enPrivacy).toContain("at most 7 days");
  expect(enPrivacy).toContain("## 9. Waiting list");
  expect(enPrivacy).not.toContain("[SMTP PROVIDER]");
  expect(enPrivacy).not.toContain("[PRIVACY EMAIL]");

  for (const heading of [
    "4.2 Datenbank, Anmeldung und Dateispeicher: Supabase",
    "9. Warteliste",
    "15. Anmeldung mit Google",
  ]) {
    const section = sectionHtml(deHtml, heading);
    expect(section, heading).not.toMatch(/\[[^\]]+\]/);
  }
  for (const heading of [
    "4.2 Database, sign-in and file storage: Supabase",
    "9. Waiting list",
    "15. Sign-in with Google",
  ]) {
    const section = sectionHtml(enHtml, heading);
    expect(section, heading).not.toMatch(/\[[^\]]+\]/);
  }

  expect(sectionHtml(deHtml, "4.2 Datenbank, Anmeldung und Dateispeicher: Supabase")).toMatch(TRANSFER_PROMISE);
  expect(sectionHtml(enHtml, "4.2 Database, sign-in and file storage: Supabase")).toMatch(TRANSFER_PROMISE);
  if (LEGAL_DRAFT) {
    expect(deHtml).toContain(DRAFT_NOTICE.de);
    expect(enHtml).toContain(DRAFT_NOTICE.en);
  }
});

const NOT_CURRENT = [
  "sofern",
  "künftig",
  "derzeit nicht",
  "derzeit läuft das nicht",
  "nicht im einsatz",
  "if we",
  "in the future",
  "does not run",
  "not in use",
  "at present",
];

function legalSentences(markdown: string) {
  return stripEditorial(markdown)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^\|?\s*:?-{3,}/.test(line) && !/^#{1,6}\s/.test(line))
    .flatMap((line) =>
      line
        .replace(/\b(bzw|Art|Abs|Nr|No|Dr|Inc|eg|ie)\./gi, (match) => match.replace(".", "§"))
        .replace(/z\. B\./g, "z§ B§")
        .split(/(?<=[.!?])\s+/)
        .map((part) => part.replace(/§/g, ".").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    );
}

function markdownSection(markdown: string, start: string, end: string) {
  const from = markdown.indexOf(start);
  const to = markdown.indexOf(end, from + start.length);
  return markdown.slice(from, to === -1 ? undefined : to);
}

test("privacy policy states current account mail and does not claim an IP rate limit", () => {
  const ipLimit = /anfragen nach ip-adresse|requests by ip address/i;
  for (const locale of routing.locales) {
    const markdown = readLegalMarkdown(locale, "datenschutz");
    const present = legalSentences(markdown).filter((sentence) => {
      if (!ipLimit.test(sentence)) return false;
      const lower = sentence.toLowerCase();
      return !NOT_CURRENT.some((word) => lower.includes(word));
    });
    expect(present, locale).toEqual([]);
    expect(markdown, locale).not.toContain("[SMTP-ANBIETER]");
    expect(markdown, locale).not.toContain("[SMTP PROVIDER]");
  }
  const dePrivacy = readLegalMarkdown("de", "datenschutz");
  const enPrivacy = readLegalMarkdown("en", "datenschutz");
  expect(dePrivacy).toContain("nur als Hash");
  expect(dePrivacy).toContain("SMTP");
  expect(dePrivacy).not.toContain("Weitere Konto-E-Mails versenden wir derzeit nicht");
  expect(dePrivacy).not.toContain("Derzeit erfolgt die Anmeldung mit Google");
  expect(enPrivacy).toContain("only as a hash");
  expect(enPrivacy).toContain("SMTP");
  expect(enPrivacy).not.toContain("We do not currently send other account emails");
  expect(enPrivacy).not.toContain("Sign-in is currently with Google");
  expect(markdownSection(dePrivacy, "## 9. Warteliste", "## 10.")).not.toMatch(/\bRolle\b/);
  expect(markdownSection(enPrivacy, "## 9. Waiting list", "## 10.")).not.toMatch(/\brole\b/i);
  expect(renderPage("de", "agb").html).toContain("support@emporobot.com");
  expect(renderPage("en", "agb").html).toContain("support@emporobot.com");
  expect(readLegalMarkdown("de", "impressum")).not.toContain("[E-MAIL-ADRESSE]");
  expect(readLegalMarkdown("en", "impressum")).not.toContain("[EMAIL ADDRESS]");
  expect(readLegalMarkdown("de", "agb")).not.toContain("[E-MAIL-ADRESSE]");
  expect(readLegalMarkdown("en", "agb")).not.toContain("[EMAIL ADDRESS]");
  expect(readLegalMarkdown("de", "agb")).not.toContain("[TELEFONNUMMER]");
  expect(readLegalMarkdown("en", "agb")).not.toContain("[PHONE NUMBER]");
});

test("privacy policies cover analytics, double opt-in, the error log and the audit log", () => {
  const dePrivacy = stripEditorial(readLegalMarkdown("de", "datenschutz"));
  const enPrivacy = stripEditorial(readLegalMarkdown("en", "datenschutz"));
  const deHtml = renderPage("de", "datenschutz").html;
  const enHtml = renderPage("en", "datenschutz").html;

  for (const phrase of [
    "## 8. Cookielose Reichweitenmessung",
    "## 11. Technisches Fehler-Log",
    "## 12. Protokoll administrativer Aktionen",
    "keine Cookies",
    "localStorage",
    "sessionStorage",
    "keine IP-Adresse",
    "DB-IP Country Lite",
    "CC BY 4.0",
    "eu-central-1",
    "Art. 6 Abs. 1 lit. f DSGVO",
    "Einzelereignisse höchstens 48 Stunden",
    "Tagessummen für 24 Monate",
    "mindestens zweimal",
    "Double-Opt-in",
    "Art. 6 Abs. 1 lit. a DSGVO",
    "IONOS SE",
    "SMTPS",
    "support@emporobot.com",
    "nach 7 Tagen",
    "500 Zeichen",
    "30 Tage nach dem letzten Auftreten",
    "3 Jahre",
    "/admin",
    "waitlist-signup",
    "waitlist-confirm",
    "waitlist-unsubscribe",
    "Serverfunktion `track`",
    "Serverfunktion `log-error`",
    "Hidro Youssef",
    "Einzelunternehmer",
    "Waldburgstr. 32",
    "53177 Bonn",
  ]) {
    expect(dePrivacy, phrase).toContain(phrase);
  }

  for (const phrase of [
    "## 8. Cookieless audience measurement",
    "## 11. Technical error log",
    "## 12. Log of administrative actions",
    "no cookies",
    "localStorage",
    "sessionStorage",
    "no IP address",
    "DB-IP Country Lite",
    "CC BY 4.0",
    "eu-central-1",
    "Art. 6(1)(f) GDPR",
    "at most 48 hours",
    "24 months",
    "at least twice",
    "Double opt-in",
    "Art. 6(1)(a) GDPR",
    "IONOS SE",
    "SMTPS",
    "support@emporobot.com",
    "after 7 days",
    "500 characters",
    "30 days after the last occurrence",
    "3 years",
    "/admin",
    "waitlist-signup",
    "waitlist-confirm",
    "waitlist-unsubscribe",
    "server function `track`",
    "server function `log-error`",
    "Hidro Youssef",
    "Sole proprietor",
    "Waldburgstr. 32",
    "53177 Bonn",
    "Germany",
  ]) {
    expect(enPrivacy, phrase).toContain(phrase);
  }

  expect(deHtml).toContain("Einzelereignisse höchstens 48 Stunden");
  expect(deHtml).toContain("24 Monate");
  expect(deHtml).toContain("nach 7 Tagen");
  expect(deHtml).toContain("30 Tage nach dem letzten Auftreten");
  expect(deHtml).toContain("3 Jahre");
  expect(enHtml).toContain("at most 48 hours");
  expect(enHtml).toContain("24 months");
  expect(enHtml).toContain("after 7 days");
  expect(enHtml).toContain("30 days after the last occurrence");
  expect(enHtml).toContain("3 years");
  expect(deHtml).not.toMatch(/Telefon:/);
  expect(enHtml).not.toMatch(/Phone:/);
  expect(deHtml).not.toMatch(/\[[^\[\]]+\]/);
  expect(enHtml).not.toMatch(/\[[^\[\]]+\]/);

  const deImprint = readLegalMarkdown("de", "impressum");
  const enImprint = readLegalMarkdown("en", "impressum");
  expect(deImprint).toContain("Hidro Youssef");
  expect(deImprint).toContain("Waldburgstr. 32");
  expect(deImprint).toContain("53177 Bonn");
  expect(deImprint).toContain("support@emporobot.com");
  expect(deImprint).toContain(
    "Kleinunternehmer gemäß § 19 UStG, daher wird keine Umsatzsteuer ausgewiesen. Eine Umsatzsteuer-Identifikationsnummer ist nicht vorhanden.",
  );
  expect(deImprint).not.toContain("Telefon:");
  expect(enImprint).toContain("Hidro Youssef");
  expect(enImprint).toContain("Waldburgstr. 32");
  expect(enImprint).toContain("53177 Bonn");
  expect(enImprint).toContain("Germany");
  expect(enImprint).toContain("support@emporobot.com");
  expect(enImprint).toContain(
    "Small business owner within the meaning of Section 19 of the German VAT Act (UStG); therefore no VAT is charged. There is no VAT identification number.",
  );
  expect(enImprint).not.toContain("Phone:");
  expect(readLegalMarkdown("de", "impressum")).not.toContain("Es können noch keine Inserate");
  expect(readLegalMarkdown("en", "impressum")).not.toContain("Listings and purchases are not yet possible");
  expect(readLegalMarkdown("de", "impressum")).toContain("keinen Treuhandservice");
  expect(readLegalMarkdown("en", "impressum")).toContain("offers no escrow service");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("in Ihrem Browser");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("Fotos bereitet Ihr Browser vor dem Hochladen auf");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("in your browser");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("Your browser prepares photos before upload");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("notify-purchase-request");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("delete-account");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("notify-purchase-request");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("delete-account");
  expect(readLegalMarkdown("de", "agb")).toContain("## 8. Hinweise für Käufer und Verbraucher");
  expect(readLegalMarkdown("de", "agb")).toContain("Die Nutzung der Plattform ist **kostenlos**");
  expect(readLegalMarkdown("en", "agb")).toContain("## 8. Information for buyers and consumers");
  expect(readLegalMarkdown("en", "agb")).toContain("Use of the Platform is **free of charge**");
  expect(readLegalMarkdown("de", "agb")).not.toContain("Vorschau- und Testphase");
  expect(readLegalMarkdown("en", "agb")).not.toContain("Preview and test phase");
  expect(readLegalMarkdown("de", "agb")).toContain("Waldburgstr. 32, 53177 Bonn, Deutschland");
  expect(readLegalMarkdown("en", "agb")).toContain("Waldburgstr. 32, 53177 Bonn, Germany");
  expect(readLegalMarkdown("de", "agb")).toContain("support@emporobot.com");
  expect(readLegalMarkdown("en", "agb")).toContain("support@emporobot.com");
});
