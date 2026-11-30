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

test("filled legal values are no longer placeholders and the address still is", () => {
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
  ]) {
    expect(tokens.has(gone), gone).toBe(false);
  }
  expect(hits.some((hit) => hit.file === "impressum.md" && hit.token === "[STRASSE UND HAUSNUMMER]")).toBe(true);
  expect(hits.some((hit) => hit.file === "impressum.md" && hit.token === "[PLZ]")).toBe(true);
  expect(hits.some((hit) => hit.file === "impressum.en.md" && hit.token === "[STREET AND NUMBER]")).toBe(true);
  expect(hits.some((hit) => hit.file === "impressum.en.md" && hit.token === "[POSTCODE]")).toBe(true);
});

test("the remaining visible placeholders are exactly this list", () => {
  const grouped = new Map<string, string[]>();
  for (const hit of findLegalPlaceholderHits()) {
    const list = grouped.get(hit.file) ?? [];
    if (!list.includes(hit.token)) list.push(hit.token);
    grouped.set(hit.file, list);
  }
  expect(Object.fromEntries(grouped)).toEqual({
    "agb.en.md": ["[X.Y]", "[STREET AND NUMBER]", "[POSTCODE]", "[30]", "[REPORTING FORM URL]", "[COMPLAINTS CHANNEL]"],
    "agb.md": ["[X.Y]", "[STRASSE UND HAUSNUMMER]", "[PLZ]", "[30]", "[MELDEFORMULAR-URL]", "[BESCHWERDE-KANAL]"],
    "datenschutz.en.md": [
      "[STREET AND NUMBER]",
      "[POSTCODE]",
      "[PROJECT-REF]",
      "[SMTP PROVIDER]",
      "[EMAIL PROVIDER FOR MAILBOXES]",
      "[PARTNER INSPECTOR with address]",
      '[Stripe Payments Europe, Limited, 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, D02 H210, Ireland ("Stripe")]',
    ],
    "datenschutz.md": [
      "[STRASSE UND HAUSNUMMER]",
      "[PLZ]",
      "[PROJEKT-REF]",
      "[SMTP-ANBIETER]",
      "[E-MAIL-ANBIETER FÜR POSTFÄCHER]",
      "[PARTNER-PRÜFER mit Anschrift]",
      "[Stripe Payments Europe, Limited, 1 Grand Canal Street Lower, Grand Canal Dock, Dublin, D02 H210, Irland („Stripe“)]",
    ],
    "impressum.en.md": ["[STREET AND NUMBER]", "[POSTCODE]", "[CONTACT FORM URL]", "[REPORTING FORM URL]", "[PRODUCT SAFETY CONTACT]"],
    "impressum.md": ["[STRASSE UND HAUSNUMMER]", "[PLZ]", "[KONTAKTFORMULAR-URL]", "[MELDEFORMULAR-URL]", "[PRODUKTSICHERHEITS-KONTAKT]"],
  });
});
