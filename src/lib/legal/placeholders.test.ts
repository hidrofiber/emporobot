import { expect, test } from "vitest";
import { findLegalPlaceholderHits, findPlaceholderHitsInSource, formatPlaceholderReport } from "./placeholders";

test("bracket placeholders in comments and markdown links are ignored", () => {
  const source = [
    "Adresse [PLZ] Bonn",
    "<!-- versteckt [GEHEIM] und [TELEFONNUMMER] -->",
    "[Kontaktformular](/kontakt)",
    "Cookie `sb-[PROJEKT-REF]-auth-token`",
  ].join("\n");
  expect(findPlaceholderHitsInSource("probe.md", source)).toEqual([
    { file: "probe.md", line: 1, token: "[PLZ]" },
    { file: "probe.md", line: 4, token: "[PROJEKT-REF]" },
  ]);
});

test("the report lists every remaining placeholder and fails closed when any remain", () => {
  const report = formatPlaceholderReport([
    { file: "impressum.md", line: 13, token: "[STRASSE UND HAUSNUMMER]" },
    { file: "impressum.md", line: 14, token: "[PLZ]" },
  ]);
  expect(report).toContain("impressum.md");
  expect(report).toContain("Zeile 13: [STRASSE UND HAUSNUMMER]");
  expect(report).toContain("Zeile 14: [PLZ]");
  expect(formatPlaceholderReport([])).toContain("Keine Platzhalter");
});

test("filled legal values are no longer placeholders", () => {
  const hits = findLegalPlaceholderHits();
  const tokens = new Set(hits.map((hit) => hit.token));
  for (const gone of [
    "[E-MAIL-ADRESSE]",
    "[EMAIL ADDRESS]",
    "[DATENSCHUTZ-E-MAIL]",
    "[PRIVACY EMAIL]",
    "[DSA-KONTAKT-E-MAIL]",
    "[DSA CONTACT EMAIL]",
    "[TELEFONNUMMER]",
    "[PHONE NUMBER]",
    "[UMSATZSTEUER-ANGABE]",
    "[VAT INFORMATION]",
    "[DATUM DER VERÖFFENTLICHUNG]",
    "[DATE OF PUBLICATION]",
    "[DATUM]",
    "[DATE]",
    "[APP-HOST mit Anschrift und Serverstandort, z. B. IONOS SE, Elgendorfer Str. 57, 56410 Montabaur, Server in Deutschland]",
    "[APP HOST with address and server location]",
    "[KONTAKTFORMULAR-URL]",
    "[CONTACT FORM URL]",
    "[PRODUKTSICHERHEITS-KONTAKT]",
    "[PRODUCT SAFETY CONTACT]",
    "[BESCHWERDE-KANAL]",
    "[COMPLAINTS CHANNEL]",
    "[X.Y]",
    "[30]",
    "[MELDEFORMULAR-URL]",
    "[REPORTING FORM URL]",
    "[E-MAIL-ANBIETER FÜR POSTFÄCHER]",
    "[EMAIL PROVIDER FOR MAILBOXES]",
    "[PARTNER-PRÜFER mit Anschrift]",
    "[PARTNER INSPECTOR with address]",
    "[PROJEKT-REF]",
    "[PROJECT-REF]",
    "[SMTP-ANBIETER]",
    "[SMTP PROVIDER]",
    "[STRASSE UND HAUSNUMMER]",
    "[PLZ]",
    "[STREET AND NUMBER]",
    "[POSTCODE]",
    "[USt-IdNr. DE…]",
    "[VAT ID DE…]",
    "[W-IdNr., falls vergeben]",
    "[W-IdNr., if issued]",
  ]) {
    expect(tokens.has(gone), gone).toBe(false);
  }
  expect(hits).toEqual([]);
});
