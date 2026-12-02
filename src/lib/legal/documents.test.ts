import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LegalArticle } from "@/components/legal-article";
import { routing, type Locale } from "@/i18n/routing";
import { DRAFT_NOTICE, LEGAL_ROBOTS, LEGAL_SLUGS, readLegalMarkdown } from "@/lib/legal/content";
import { findLegalPlaceholderHits } from "@/lib/legal/placeholders";
import { stripEditorial } from "@/lib/legal/render";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";

function renderPage(locale: Locale, slug: (typeof LEGAL_SLUGS)[number]) {
  const markdown = readLegalMarkdown(locale, slug);
  const html = renderToStaticMarkup(
    createElement(LegalArticle, {
      markdown,
      draftNotice: DRAFT_NOTICE[locale],
      locale,
      renderLink: (href: string, children: ReactNode) => createElement("a", { href }, children),
    }),
  );
  return { markdown, html };
}

test("draft notices name the text as not yet legally reviewed", () => {
  expect(DRAFT_NOTICE.de).toBe("Entwurf – noch nicht rechtlich geprüft");
  expect(DRAFT_NOTICE.en).toBe("Draft – not yet legally reviewed");
  expect(LEGAL_ROBOTS).toBe("noindex");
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
      expect(html, `${locale}/${slug}`).toContain(DRAFT_NOTICE[locale]);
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

test("editorial notes stay in the markdown sources", () => {
  expect(readLegalMarkdown("de", "impressum")).toContain(
    "Nicht ohne anwaltliche Prüfung als endgültig veröffentlichen",
  );
  expect(readLegalMarkdown("de", "impressum")).toContain("liste-platzhalter.md");
  expect(readLegalMarkdown("de", "impressum")).toContain("⚖️");
  expect(readLegalMarkdown("en", "impressum")).toContain("Do not publish as final without legal review");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("technik-vorschlag-datenschutz.md");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("supabase-pruefung.md");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("Sections are marked");
  expect(readLegalMarkdown("de", "agb")).toContain("PRÜFEN");
  expect(readLegalMarkdown("en", "agb")).toContain("REVIEW");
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

test("privacy and terms use the v3 drafts", () => {
  const dePrivacy = renderPage("de", "datenschutz").html;
  const enPrivacy = renderPage("en", "datenschutz").html;
  const deTerms = renderPage("de", "agb").html;
  const enTerms = renderPage("en", "agb").html;

  expect(readLegalMarkdown("de", "datenschutz")).toContain("Entwurf v4");
  expect(dePrivacy).not.toContain("Entwurf v4");
  expect(dePrivacy).toContain("Hidro Youssef<br/>Einzelunternehmer<br/>");
  expect(dePrivacy).toContain('E-Mail: <a href="mailto:support@emporobot.com">support@emporobot.com</a>');
  expect(dePrivacy).not.toContain("Telefon:");
  expect(dePrivacy).not.toContain("[TELEFONNUMMER]");
  expect(dePrivacy).not.toContain("[DATENSCHUTZ-E-MAIL]");
  expect(dePrivacy).toContain("Stand: 02.12.2026");
  expect(dePrivacy).toContain("IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Deutschland");
  expect(enPrivacy).toContain("Hidro Youssef<br/>Sole proprietor<br/>");
  expect(enPrivacy).toContain('Email: <a href="mailto:support@emporobot.com">support@emporobot.com</a>');
  expect(enPrivacy).not.toContain("Phone:");
  expect(enPrivacy).not.toContain("[PHONE NUMBER]");
  expect(enPrivacy).not.toContain("[PRIVACY EMAIL]");
  expect(enPrivacy).toContain("Last updated: 2 December 2026");
  expect(enPrivacy).toContain("IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Germany");
  expect(dePrivacy).toContain("Supabase");
  expect(dePrivacy).toContain("Social Login");
  expect(dePrivacy).toContain("7 Tage");
  expect(dePrivacy).toContain("emporobot-theme");
  expect(dePrivacy).toContain("Suche und Filter");
  expect(dePrivacy).toContain("Partner- und Händlerangebote gibt es derzeit noch nicht");
  expect(dePrivacy).toContain("nicht verfügbar");
  expect(dePrivacy).toContain("keine Zahlungen");
  expect(dePrivacy).toContain("sb-nnejmawswuyllkzdxnik-auth-token");
  expect(dePrivacy).toContain('tabindex="0"');
  expect(dePrivacy).toContain('role="region"');
  expect(dePrivacy).toContain('aria-label="6. Cookies und Speicherung auf Ihrem Endgerät (§ 25 TDDDG). Tabelle, seitwärts scrollbar"');
  expect(dePrivacy).toContain('aria-label="18. Speicherdauer im Überblick. Tabelle, seitwärts scrollbar"');
  expect(dePrivacy).toContain("Seitwärts scrollen");
  expect(enPrivacy).toContain('aria-label="6. Cookies and storage on your device (Section 25 TDDDG). Table, scroll sideways"');
  expect(enPrivacy).toContain('aria-label="18. Retention overview. Table, scroll sideways"');
  expect(enPrivacy).toContain("Scroll sideways");

  expect(readLegalMarkdown("en", "datenschutz")).toContain("Draft v4");
  expect(enPrivacy).not.toContain("Draft v4");
  expect(enPrivacy).toContain("Supabase");
  expect(enPrivacy).toContain("7 days");
  expect(enPrivacy).toContain("emporobot-theme");
  expect(enPrivacy).toContain("not available");
  expect(enPrivacy).toContain("sb-nnejmawswuyllkzdxnik-auth-token-code-verifier");

  expect(readLegalMarkdown("de", "agb")).toContain("## 14a. Partner- und Händlerangebote");
  expect(deTerms).toContain("14a. Partner- und Händlerangebote");
  expect(deTerms).toContain("Derzeit nicht verfügbar");
  expect(deTerms).toContain("Angekündigte Funktionen sind keine Zusage");
  expect(readLegalMarkdown("en", "agb")).toContain("## 14a. Partner and merchant offers");
  expect(enTerms).toContain("14a. Partner and merchant offers");
  expect(enTerms).toContain("Currently not available");
  expect(enTerms).toContain('href="/datenschutz"');
  expect(enTerms).not.toContain("/en/privacy");
  expect(deTerms).toContain('href="/datenschutz"');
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
  const dePrivacy = readLegalMarkdown("de", "datenschutz");
  const enPrivacy = readLegalMarkdown("en", "datenschutz");
  expect(dePrivacy).toContain(
    "Sofern künftig Partnerangebote angezeigt werden, können auch Klicks darauf über eine eigene Weiterleitung, ohne Cookies und ohne Partner-Pixel, verarbeitet werden; derzeit werden keine Partnerangebote angezeigt (siehe Abschnitt 12).",
  );
  expect(enPrivacy).toContain(
    "If partner offers are displayed in the future, clicks on them may also be processed via our own redirect, without cookies and without partner pixels; no partner offers are currently displayed (see Section 12).",
  );
  expect(dePrivacy).not.toContain("Klicks auf Partner- und Händlerangebote zählen wir");
  expect(enPrivacy).not.toContain("We count clicks on partner and merchant offers via our own redirect");
  expect(readLegalMarkdown("de", "agb")).toContain(
    "Sofern Emporobot künftig Partner- oder Händlerangebote anzeigt, werden diese als solche gekennzeichnet",
  );
  expect(readLegalMarkdown("en", "agb")).toContain(
    "If Emporobot displays partner or merchant offers in the future, they will be labelled as such",
  );
  expect(renderPage("de", "datenschutz").html).toContain("Sofern künftig Partnerangebote angezeigt werden");
  expect(renderPage("en", "datenschutz").html).toContain("If partner offers are displayed in the future");
  expect(renderPage("de", "agb").html).toContain("Sofern Emporobot künftig Partner- oder Händlerangebote anzeigt");
  expect(renderPage("en", "agb").html).toContain("If Emporobot displays partner or merchant offers in the future");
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

test("privacy drafts describe Google login, Supabase in Frankfurt, the seven-day session and the waitlist", () => {
  const dePrivacy = readLegalMarkdown("de", "datenschutz");
  const enPrivacy = readLegalMarkdown("en", "datenschutz");
  const deHtml = renderPage("de", "datenschutz").html;
  const enHtml = renderPage("en", "datenschutz").html;

  expect(dePrivacy).toContain("## 11. Anmeldung mit Google (Social Login)");
  expect(dePrivacy).toContain("Google Ireland Limited");
  expect(dePrivacy).toContain("Supabase Inc.");
  expect(dePrivacy).toContain("Frankfurt am Main");
  expect(dePrivacy).toContain("eu-central-1");
  expect(dePrivacy).toContain("höchstens 7 Tage");
  expect(dePrivacy).toContain("## 7. Warteliste");
  expect(dePrivacy).not.toContain("[SMTP-ANBIETER]");
  expect(dePrivacy).not.toContain("[DATENSCHUTZ-E-MAIL]");

  expect(enPrivacy).toContain("## 11. Sign in with Google (Social Login)");
  expect(enPrivacy).toContain("Google Ireland Limited");
  expect(enPrivacy).toContain("Supabase Inc.");
  expect(enPrivacy).toContain("Frankfurt am Main");
  expect(enPrivacy).toContain("eu-central-1");
  expect(enPrivacy).toContain("at most 7 days");
  expect(enPrivacy).toContain("## 7. Waitlist");
  expect(enPrivacy).not.toContain("[SMTP PROVIDER]");
  expect(enPrivacy).not.toContain("[PRIVACY EMAIL]");

  for (const heading of [
    "4.2 Datenbank, Anmeldung und Dateispeicher: Supabase (Frankfurt)",
    "6b. Sitzung nach der Anmeldung",
    "7. Warteliste",
    "11. Anmeldung mit Google (Social Login)",
  ]) {
    const section = sectionHtml(deHtml, heading);
    expect(section, heading).toContain(DRAFT_NOTICE.de);
    expect(section, heading).toContain('role="note"');
    expect(section, heading).not.toMatch(/\[[^\]]+\]/);
  }
  for (const heading of [
    "4.2 Database, login and file storage: Supabase (Frankfurt)",
    "6b. Session after sign-in",
    "7. Waitlist",
    "11. Sign in with Google (Social Login)",
  ]) {
    const section = sectionHtml(enHtml, heading);
    expect(section, heading).toContain(DRAFT_NOTICE.en);
    expect(section, heading).toContain('role="note"');
    expect(section, heading).not.toMatch(/\[[^\]]+\]/);
  }

  expect(sectionHtml(deHtml, "4.2 Datenbank, Anmeldung und Dateispeicher: Supabase (Frankfurt)")).not.toMatch(
    TRANSFER_PROMISE,
  );
  expect(sectionHtml(enHtml, "4.2 Database, login and file storage: Supabase (Frankfurt)")).not.toMatch(
    TRANSFER_PROMISE,
  );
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
  expect(dePrivacy).toContain("Das Passwort legen wir nicht im Klartext");
  expect(dePrivacy).toContain("nur als Hash");
  expect(dePrivacy).toContain("SMTP");
  expect(dePrivacy).not.toContain("Weitere Konto-E-Mails versenden wir derzeit nicht");
  expect(dePrivacy).not.toContain("Derzeit erfolgt die Anmeldung mit Google");
  expect(enPrivacy).toContain("only as a hash");
  expect(enPrivacy).toContain("SMTP");
  expect(enPrivacy).not.toContain("We do not currently send other account emails");
  expect(enPrivacy).not.toContain("Sign-in is currently with Google");
  expect(markdownSection(dePrivacy, "## 7. Warteliste", "## 8.")).not.toMatch(/\bRolle\b/);
  expect(markdownSection(enPrivacy, "## 7. Waitlist", "## 8.")).not.toMatch(/\brole\b/i);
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
    "## 6c. Cookielose Nutzungs- und Reichweitenanalyse",
    "## 8a. Technisches Fehler-Log",
    "## 8b. Protokoll administrativer Aktionen",
    "keine Cookies",
    "localStorage",
    "sessionStorage",
    "keine IP-Adresse",
    "DB-IP Country Lite",
    "CC BY 4.0",
    "eu-central-1",
    "Art. 6 Abs. 1 lit. f DSGVO",
    "Rohereignisse höchstens 48 Stunden",
    "Tagessummen und Tages-Funnels 24 Monate",
    "mindestens zwei Treffern",
    "Double-Opt-in",
    "Art. 6 Abs. 1 lit. a DSGVO",
    "IONOS SE",
    "SMTPS",
    "support@emporobot.com",
    "nach 7 Tagen",
    "500 Zeichen",
    "30 Tage nach dem letzten Auftreten",
    "3 Jahre nach dem Zeitpunkt der Aktion",
    "/admin",
    "waitlist-signup",
    "waitlist-confirm",
    "waitlist-unsubscribe",
    "Funktion `track`",
    "Funktion `log-error`",
    "Hidro Youssef",
    "Einzelunternehmer",
    "Waldburgstr. 32",
    "53177 Bonn",
  ]) {
    expect(dePrivacy, phrase).toContain(phrase);
  }

  for (const phrase of [
    "## 6c. Cookieless usage and reach measurement",
    "## 8a. Technical error log",
    "## 8b. Log of administrative actions",
    "no cookies",
    "localStorage",
    "sessionStorage",
    "no IP address",
    "DB-IP Country Lite",
    "CC BY 4.0",
    "eu-central-1",
    "Art. 6(1)(f) GDPR",
    "Raw events at most 48 hours",
    "Daily totals and daily funnels for 24 months",
    "at least two occurrences",
    "Double opt-in",
    "Art. 6(1)(a) GDPR",
    "IONOS SE",
    "SMTPS",
    "support@emporobot.com",
    "after 7 days",
    "500 characters",
    "30 days after the last occurrence",
    "3 years after the time of the action",
    "/admin",
    "waitlist-signup",
    "waitlist-confirm",
    "waitlist-unsubscribe",
    "function `track`",
    "function `log-error`",
    "Hidro Youssef",
    "Sole proprietor",
    "Waldburgstr. 32",
    "53177 Bonn",
    "Germany",
  ]) {
    expect(enPrivacy, phrase).toContain(phrase);
  }

  expect(deHtml).toContain("Rohereignisse höchstens 48 Stunden");
  expect(deHtml).toContain("24 Monate");
  expect(deHtml).toContain("nach 7 Tagen");
  expect(deHtml).toContain("30 Tage nach dem letzten Auftreten");
  expect(deHtml).toContain("3 Jahre");
  expect(enHtml).toContain("Raw events at most 48 hours");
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
  expect(readLegalMarkdown("de", "impressum")).toContain("reine Vermittlungsplattform");
  expect(readLegalMarkdown("de", "impressum")).toContain("keinen Treuhandservice");
  expect(readLegalMarkdown("en", "impressum")).toContain("pure intermediary platform");
  expect(readLegalMarkdown("en", "impressum")).toContain("does not offer an escrow service");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("in Ihrem Browser");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("Auf unserem Server bereiten wir die Fotos nicht auf");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("in your browser");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("We do not prepare the photos on our server");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("notify-purchase-request");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("delete-account");
  expect(readLegalMarkdown("de", "datenschutz")).toContain("submit_content_report");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("notify-purchase-request");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("delete-account");
  expect(readLegalMarkdown("en", "datenschutz")).toContain("submit_content_report");
  expect(readLegalMarkdown("de", "agb")).toContain("## 19. Startbetrieb und angekündigte Funktionen");
  expect(readLegalMarkdown("de", "agb")).toContain("Kostenlose Startphase");
  expect(readLegalMarkdown("de", "agb")).toContain("Firmenname und USt-IdNr. freiwillig");
  expect(readLegalMarkdown("en", "agb")).toContain("## 19. Launch operation and announced features");
  expect(readLegalMarkdown("en", "agb")).toContain("Free launch phase");
  expect(readLegalMarkdown("en", "agb")).toContain("company name and VAT identification number are optional");
  expect(readLegalMarkdown("de", "agb")).not.toContain("Vorschau- und Testphase");
  expect(readLegalMarkdown("en", "agb")).not.toContain("Preview and test phase");
  expect(readLegalMarkdown("de", "agb")).toContain("Waldburgstr. 32, 53177 Bonn, Deutschland");
  expect(readLegalMarkdown("en", "agb")).toContain("Waldburgstr. 32, 53177 Bonn, Germany");
  expect(readLegalMarkdown("de", "agb")).toContain("support@emporobot.com");
  expect(readLegalMarkdown("en", "agb")).toContain("support@emporobot.com");
});
