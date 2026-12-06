/**
 * Einzige Quelle des Beispielkatalogs (P2).
 * `npm run seed:generate` schreibt daraus `supabase/seed.sql`,
 * `src/data/sample-catalog.ts` und die SVG-Platzhalter.
 * Namen, Preise, Orte und Kurse sind erfunden. Keine Live-Daten.
 */

export const SAMPLE_AS_OF = "2026-01-15";
export const SAMPLE_FX_SOURCE = "example" as const;
export const SAMPLE_TIMESTAMP = "2026-01-15T12:00:00.000Z";

export const SAMPLE_FX_NOTICE = {
  de: "Feste Beispielkurse vom 15.01.2026. Keine EZB-Kurse und keine Live-Daten.",
  en: "Fixed sample rates dated 15 January 2026. Not ECB rates and not live data.",
} as const;

const CATEGORY_COPY = [
  { n: 1, slug: "humanoid", nameDe: "Humanoide", nameEn: "Humanoids" },
  { n: 2, slug: "industrial", nameDe: "Industrie", nameEn: "Industrial" },
  { n: 3, slug: "service", nameDe: "Service", nameEn: "Service" },
  { n: 4, slug: "home", nameDe: "Haushalt", nameEn: "Household" },
  { n: 5, slug: "drone", nameDe: "Drohnen", nameEn: "Drones" },
] as const;

const CONDITION_COPY = [
  {
    n: 1,
    code: "new",
    labelDe: "Neu",
    labelEn: "New",
    criteriaDe:
      "Unbenutzt und vollständig. Keine Gebrauchsspuren, Zubehör wie vom Hersteller geliefert, Originalverpackung oder gleichwertig.",
    criteriaEn:
      "Unused and complete. No signs of wear, accessories as supplied by the manufacturer, original packaging or equivalent.",
    sortOrder: 1,
    textDe: "Unbenutzt. Der Beispieltext nennt das Gerät vollständig und ohne Gebrauchsspuren.",
    textEn: "Unused. The sample text calls the machine complete and without wear.",
    defectsDe: null,
    defectsEn: null,
  },
  {
    n: 2,
    code: "like_new",
    labelDe: "Wie neu",
    labelEn: "Like new",
    criteriaDe:
      "Kaum benutzt, keine sichtbaren Gebrauchsspuren. Voll funktionsfähig, Zubehör im Wesentlichen vollständig.",
    criteriaEn:
      "Barely used, no visible wear. Fully functional, accessories essentially complete.",
    sortOrder: 2,
    textDe: "Kaum genutzt. Die Beispiel-Selbstauskunft nennt keine sichtbaren Spuren.",
    textEn: "Barely used. The sample note names no visible marks.",
    defectsDe: null,
    defectsEn: null,
  },
  {
    n: 3,
    code: "good_used",
    labelDe: "Gut gebraucht",
    labelEn: "Good used",
    criteriaDe:
      "Regulär genutzt, mit leichten Spuren. Voll funktionsfähig. Abweichungen vom Neuzustand sind in der Selbstauskunft zu nennen.",
    criteriaEn:
      "Regularly used, with light marks. Fully functional. Anything short of new condition belongs in the seller disclosure.",
    sortOrder: 3,
    textDe: "Regulär genutzt. Eine kleine Schramme an der Verkleidung steht in der Beispiel-Selbstauskunft.",
    textEn: "Used regularly. The sample note names a small scuff on the cover.",
    defectsDe: "Kleine Schramme an der Verkleidung.",
    defectsEn: "Small scuff on the cover.",
  },
  {
    n: 4,
    code: "used_visible_wear",
    labelDe: "Gebraucht mit Gebrauchsspuren",
    labelEn: "Used with visible wear",
    criteriaDe:
      "Deutlich genutzt, sichtbare Spuren an Gehäuse oder Verschleißteilen. Funktion ist gegeben. Bekannte Mängel gehören in die Selbstauskunft.",
    criteriaEn:
      "Clearly used, with visible marks on the housing or wear parts. Still functional. Known faults belong in the seller disclosure.",
    sortOrder: 4,
    textDe: "Deutlich genutzt. Die Beispiel-Selbstauskunft nennt Kratzer und ein lockeres Abdeckteil.",
    textEn: "Clearly used. The sample note names scratches and a loose cover piece.",
    defectsDe: "Kratzer und ein lockeres Abdeckteil.",
    defectsEn: "Scratches and a loose cover piece.",
  },
  {
    n: 5,
    code: "for_parts",
    labelDe: "Für Teile / defekt",
    labelEn: "For parts / defective",
    criteriaDe:
      "Nicht betriebsbereit oder nur als Ersatzteilspender geeignet. Defekte und fehlende Teile sind vollständig zu beschreiben.",
    criteriaEn:
      "Not operational, or useful for spare parts only. Defects and missing parts must be described in full.",
    sortOrder: 5,
    textDe: "Nicht betriebsbereit. Die Beispiel-Selbstauskunft nennt einen defekten Antrieb und fehlende Kabel.",
    textEn: "Not operational. The sample note names a failed drive and missing cables.",
    defectsDe: "Antrieb defekt, Kabel fehlen.",
    defectsEn: "Drive failed, cables missing.",
  },
] as const;

/** ISO-4217-Exponent. JPY und KRW haben keine Untereinheit. */
export const SAMPLE_CURRENCIES = {
  EUR: 2,
  USD: 2,
  GBP: 2,
  CHF: 2,
  JPY: 0,
  SEK: 2,
  CAD: 2,
  AUD: 2,
  PLN: 2,
  KRW: 0,
} as const;

export type SampleCurrency = keyof typeof SAMPLE_CURRENCIES;

const SELLER_COPY = [
  { n: 1, slug: "nebelrad", displayName: "Werkstatt Nebelrad", sellerType: "privat", country: "DE", locale: "de", displayCurrency: "EUR" },
  { n: 2, slug: "lumenkamm", displayName: "Atelier Lumenkamm", sellerType: "haendler", country: "FR", locale: "en", displayCurrency: "EUR" },
  { n: 3, slug: "silbernaht", displayName: "Kontor Silbernaht", sellerType: "haendler", country: "US", locale: "en", displayCurrency: "USD" },
  { n: 4, slug: "brummbein", displayName: "Hofstelle Brummbein", sellerType: "privat", country: "CH", locale: "de", displayCurrency: "CHF" },
  { n: 5, slug: "klammergut", displayName: "Studio Klammergut", sellerType: "haendler", country: "JP", locale: "en", displayCurrency: "JPY" },
  { n: 6, slug: "laternenhof", displayName: "Laternenhof Waren", sellerType: "privat", country: "GB", locale: "en", displayCurrency: "GBP" },
  { n: 7, slug: "kiesfeder", displayName: "Kiesfeder Handel", sellerType: "haendler", country: "SE", locale: "en", displayCurrency: "SEK" },
  { n: 8, slug: "quellbach", displayName: "Quellbach Geräte", sellerType: "privat", country: "AT", locale: "de", displayCurrency: "EUR" },
  { n: 9, slug: "federhain", displayName: "Federhain Depot", sellerType: "haendler", country: "CA", locale: "en", displayCurrency: "CAD" },
  { n: 10, slug: "dunstmarkt", displayName: "Dunstmarkt Lager", sellerType: "privat", country: "AU", locale: "en", displayCurrency: "AUD" },
  { n: 11, slug: "binsenkontor", displayName: "Binsenkontor", sellerType: "haendler", country: "PL", locale: "en", displayCurrency: "PLN" },
  { n: 12, slug: "talfuchs", displayName: "Talfuchs Lager", sellerType: "privat", country: "NL", locale: "en", displayCurrency: "EUR" },
  { n: 13, slug: "moosgelenk", displayName: "Moosgelenk Hof", sellerType: "privat", country: "KR", locale: "en", displayCurrency: "KRW" },
] as const;

const LISTING_COPY = [
  { n: 1, title: "Nebelwerk Gelenkarm", category: "industrial", condition: "good_used", offerType: "used", seller: 1, city: "Nebelstadt", currency: "EUR", priceAmountMinor: 480000, status: "published", hours: 840 },
  { n: 2, title: "Silbernaht Schweißarm", category: "industrial", condition: "new", offerType: "new", seller: 3, city: "Silberfurt", currency: "USD", priceAmountMinor: 264000, status: "published", hours: 0 },
  { n: 3, title: "Brummbein Schieber", category: "industrial", condition: "like_new", offerType: "used", seller: 4, city: "Brummhof", currency: "CHF", priceAmountMinor: 285000, status: "published", hours: 60 },
  { n: 4, title: "Harnischrad Portal", category: "industrial", condition: "used_visible_wear", offerType: "used", seller: 2, city: "Kieshafen", currency: "EUR", priceAmountMinor: 190000, status: "published", hours: 2400 },
  { n: 5, title: "Knotenrad Etikett", category: "industrial", condition: "for_parts", offerType: "used", seller: 8, city: "Quellbach", currency: "EUR", priceAmountMinor: 45000, status: "published", hours: 6100 },
  { n: 6, title: "Orbiton Hallenläufer", category: "industrial", condition: "good_used", offerType: "used", seller: 11, city: "Binsenfeld", currency: "PLN", priceAmountMinor: 860000, status: "published", hours: 1500 },
  { n: 7, title: "Quellspinne Regalheber", category: "service", condition: "new", offerType: "new", seller: 7, city: "Federholm", currency: "SEK", priceAmountMinor: 1100000, status: "published", hours: 0 },
  { n: 8, title: "Kiesrad Lagerläufer", category: "service", condition: "like_new", offerType: "used", seller: 9, city: "Ortwinkel", currency: "CAD", priceAmountMinor: 240000, status: "published", hours: 80 },
  { n: 9, title: "Laternenbein Zweiarm", category: "service", condition: "good_used", offerType: "used", seller: 6, city: "Laternental", currency: "GBP", priceAmountMinor: 175000, status: "published", hours: 960 },
  { n: 10, title: "Nachtkamm Sortierer", category: "service", condition: "used_visible_wear", offerType: "used", seller: 10, city: "Dunstmarkt", currency: "AUD", priceAmountMinor: 198000, status: "published", hours: 3200 },
  { n: 11, title: "Talfuchs Paketroller", category: "service", condition: "for_parts", offerType: "used", seller: 12, city: "Talfurt", currency: "EUR", priceAmountMinor: 32000, status: "published", hours: 4700 },
  { n: 12, title: "Staubfuchs Bodenhelfer", category: "home", condition: "new", offerType: "new", seller: 1, city: "Nebelstadt", currency: "EUR", priceAmountMinor: 89000, status: "published", hours: 0 },
  { n: 13, title: "Moosgelenk Küchenhilfe", category: "home", condition: "like_new", offerType: "used", seller: 13, city: "Mooshafen", currency: "KRW", priceAmountMinor: 1450000, status: "published", hours: 30 },
  { n: 14, title: "Glanzmulde Bürste", category: "home", condition: "good_used", offerType: "used", seller: 5, city: "Klammerfeld", currency: "JPY", priceAmountMinor: 128000, status: "published", hours: 420 },
  { n: 15, title: "Pfotenrad Hofkarre", category: "home", condition: "used_visible_wear", offerType: "used", seller: 4, city: "Brummhof", currency: "CHF", priceAmountMinor: 95000, status: "published", hours: 1800 },
  { n: 16, title: "Flockenspindel Wickler", category: "home", condition: "new", offerType: "new", seller: 2, city: "Kieshafen", currency: "EUR", priceAmountMinor: 210000, status: "published", hours: 0 },
  { n: 17, title: "Wirbelkamm Bein", category: "humanoid", condition: "new", offerType: "new", seller: 5, city: "Klammerfeld", currency: "JPY", priceAmountMinor: 960000, status: "published", hours: 0 },
  { n: 18, title: "Lumenkamm Greifhand", category: "humanoid", condition: "like_new", offerType: "used", seller: 3, city: "Silberfurt", currency: "USD", priceAmountMinor: 440000, status: "published", hours: 50 },
  { n: 19, title: "Binsenarm Montage", category: "humanoid", condition: "good_used", offerType: "used", seller: 6, city: "Laternental", currency: "GBP", priceAmountMinor: 620000, status: "published", hours: 1100 },
  { n: 20, title: "Ortwinkel Deckenläufer", category: "humanoid", condition: "used_visible_wear", offerType: "used", seller: 9, city: "Ortwinkel", currency: "CAD", priceAmountMinor: 510000, status: "published", hours: 2700 },
  { n: 21, title: "Klammerling Tischgerät", category: "humanoid", condition: "for_parts", offerType: "used", seller: 8, city: "Quellbach", currency: "EUR", priceAmountMinor: 70000, status: "published", hours: 3900 },
  { n: 22, title: "Dunstkahn Flügel", category: "drone", condition: "new", offerType: "new", seller: 10, city: "Dunstmarkt", currency: "AUD", priceAmountMinor: 330000, status: "published", hours: 0 },
  { n: 23, title: "Schattenkiel Dachflügel", category: "drone", condition: "like_new", offerType: "used", seller: 7, city: "Federholm", currency: "SEK", priceAmountMinor: 2750000, status: "published", hours: 25 },
  { n: 24, title: "Höhenkamm Flügel", category: "drone", condition: "used_visible_wear", offerType: "used", seller: 11, city: "Binsenfeld", currency: "PLN", priceAmountMinor: 640000, status: "published", hours: 900 },
  { n: 25, title: "Graupelzange Ersatz", category: "industrial", condition: "good_used", offerType: "used", seller: 1, city: "Graupelhof", currency: "EUR", priceAmountMinor: 150000, status: "draft", hours: 2000 },
  { n: 26, title: "Nebeldock Prototyp", category: "drone", condition: "for_parts", offerType: "used", seller: 12, city: "Nebeldock", currency: "EUR", priceAmountMinor: 25000, status: "hidden", hours: 12 },
  { n: 27, title: "Rauhspindel Stillstand", category: "service", condition: "good_used", offerType: "used", seller: 7, city: "Federholm", currency: "SEK", priceAmountMinor: 220000, status: "paused", hours: 640 },
] as const;

const FX_COPY = [
  { n: 1, base: "EUR", quote: "USD", rate: "1.1000000000" },
  { n: 2, base: "EUR", quote: "GBP", rate: "0.8500000000" },
  { n: 3, base: "EUR", quote: "CHF", rate: "0.9500000000" },
  { n: 4, base: "EUR", quote: "JPY", rate: "160.0000000000" },
  { n: 5, base: "EUR", quote: "SEK", rate: "11.0000000000" },
  { n: 6, base: "EUR", quote: "CAD", rate: "1.5000000000" },
  { n: 7, base: "EUR", quote: "AUD", rate: "1.6500000000" },
  { n: 8, base: "EUR", quote: "PLN", rate: "4.3000000000" },
  { n: 9, base: "EUR", quote: "KRW", rate: "1450.0000000000" },
] as const;

export const SAMPLE_CUSTOMS = {
  de: "Beispielhinweis zur Ausfuhr, kein amtliches Dokument.",
  en: "Sample export note, not an official document.",
} as const;

export const SAMPLE_SHIPPING = [
  { kind: "pickup" },
  { kind: "carrier_on_request" },
] as const;

const CUSTOMS_LISTING_NUMBERS = new Set([2, 13, 17]);
const PLUS_VAT_NUMBERS = new Set([2]);

/** Anbieter- und GPSR-Angaben aus der Katalogwelt. Optionale Nummern bleiben leer und werden als NULL gespeichert. */
export const SAMPLE_TRADER_NOTICES = {
  2: {
    legalName: "Kontor Silbernaht",
    legalForm: "Inc.",
    street: "Silbersteg 4",
    postalCode: "S-04",
    city: "Silberfurt",
    countryCode: "US",
    email: "support@emporobot.com",
    phone: "",
    registerName: "",
    registerNumber: "",
    vatId: "",
    manufacturerName: "Nähwerk",
    manufacturerAddress: "Nebelsteig 2, Nebelstadt",
    manufacturerContact: "Nähwerk Kundendienst, Nebelstadt",
    manufacturerInEu: true,
    euResponsibleName: "",
    euResponsibleAddress: "",
    euResponsibleContact: "",
    productIdentifier: "SN-2",
    safetyWarnings: "Nicht ohne Schutzzaun betreiben.",
    weeeRegistration: "",
    lucidNumber: "",
  },
} as const;

/** Pflichtangaben je Händlerkonto. Die öffentliche Adresse ist die eigene Support-Adresse. */
export const SAMPLE_DEALER_PROFILES = {
  2: { legalForm: "SARL", street: "Kieskai 2", postalCode: "K-02", city: "Kieshafen" },
  3: { legalForm: "Inc.", street: "Silbersteg 4", postalCode: "S-04", city: "Silberfurt" },
  5: { legalForm: "GK", street: "Klammersteg 5", postalCode: "KK-5", city: "Klammerfeld" },
  7: { legalForm: "AB", street: "Federsteg 7", postalCode: "F-07", city: "Federholm" },
  9: { legalForm: "Inc.", street: "Ortsteg 9", postalCode: "O-09", city: "Ortwinkel" },
  11: { legalForm: "Sp. z o.o.", street: "Binsensteg 11", postalCode: "B-11", city: "Binsenfeld" },
} as const;

export const SAMPLE_SUPPORT_EMAIL = "support@emporobot.com";

export type SampleCategorySlug = (typeof CATEGORY_COPY)[number]["slug"];
export type SampleConditionCode = (typeof CONDITION_COPY)[number]["code"];
export type SampleListingStatus = (typeof LISTING_COPY)[number]["status"];

export function sampleId(kind: "a" | "b" | "c" | "d" | "e" | "f", n: number) {
  return `${kind}1000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

export const SAMPLE_CATEGORIES = CATEGORY_COPY.map((row) => ({
  ...row,
  id: sampleId("a", row.n),
}));

export const SAMPLE_CONDITIONS = CONDITION_COPY.map((row) => ({
  ...row,
  id: sampleId("b", row.n),
}));

export const SAMPLE_SELLERS = SELLER_COPY.map((row) => ({
  ...row,
  id: sampleId("c", row.n),
  email: `demo-${row.slug}@example.invalid`,
}));

export const SAMPLE_FX_RATES = FX_COPY.map((row) => ({
  ...row,
  id: sampleId("f", row.n),
  asOf: SAMPLE_AS_OF,
  source: SAMPLE_FX_SOURCE,
}));

function conditionByCode(code: SampleConditionCode) {
  const found = SAMPLE_CONDITIONS.find((row) => row.code === code);
  if (!found) throw new Error(`Unknown condition ${code}`);
  return found;
}

function sellerByNumber(n: number) {
  const found = SAMPLE_SELLERS.find((row) => row.n === n);
  if (!found) throw new Error(`Unknown seller ${n}`);
  return found;
}

export const SAMPLE_LISTINGS = LISTING_COPY.map((row) => {
  const condition = conditionByCode(row.condition);
  const seller = sellerByNumber(row.seller);
  const hoursDe =
    row.condition === "new" ? "" : ` Betriebsstunden in der Beispiel-Selbstauskunft: ${row.hours}.`;
  const hoursEn = row.condition === "new" ? "" : ` Operating hours in the sample note: ${row.hours}.`;
  return {
    ...row,
    id: sampleId("d", row.n),
    mediaId: sampleId("e", row.n),
    imagePath: `sample/${sampleId("d", row.n)}.svg`,
    sellerId: seller.id,
    country: seller.country,
    descriptionDe: `${condition.textDe}${hoursDe}`,
    descriptionEn: `${condition.textEn}${hoursEn}`,
    knownDefectsDe: condition.defectsDe,
    knownDefectsEn: condition.defectsEn,
    customsNoteDe: CUSTOMS_LISTING_NUMBERS.has(row.n) ? SAMPLE_CUSTOMS.de : null,
    customsNoteEn: CUSTOMS_LISTING_NUMBERS.has(row.n) ? SAMPLE_CUSTOMS.en : null,
    selfDisclosureConfirmed: row.status !== "draft",
    vatMode: PLUS_VAT_NUMBERS.has(row.n) ? ("plus_vat" as const) : ("private_no_vat" as const),
  };
});

export function collectSeedText() {
  const parts: string[] = [
    SAMPLE_FX_NOTICE.de,
    SAMPLE_FX_NOTICE.en,
    SAMPLE_CUSTOMS.de,
    SAMPLE_CUSTOMS.en,
  ];
  for (const row of SAMPLE_CATEGORIES) parts.push(row.slug, row.nameDe, row.nameEn);
  for (const row of SAMPLE_CONDITIONS) {
    parts.push(row.code, row.labelDe, row.labelEn, row.criteriaDe, row.criteriaEn, row.textDe, row.textEn);
    if (row.defectsDe) parts.push(row.defectsDe);
    if (row.defectsEn) parts.push(row.defectsEn);
  }
  for (const row of SAMPLE_SELLERS) parts.push(row.displayName, row.slug, row.email, row.country);
  for (const row of SAMPLE_LISTINGS) {
    parts.push(
      row.title,
      row.city,
      row.descriptionDe,
      row.descriptionEn,
      row.country,
      row.currency,
    );
    if (row.knownDefectsDe) parts.push(row.knownDefectsDe);
    if (row.knownDefectsEn) parts.push(row.knownDefectsEn);
    if (row.customsNoteDe) parts.push(row.customsNoteDe);
    if (row.customsNoteEn) parts.push(row.customsNoteEn);
    const notice = SAMPLE_TRADER_NOTICES[row.n as keyof typeof SAMPLE_TRADER_NOTICES];
    if (notice) {
      parts.push(
        notice.legalName,
        notice.legalForm,
        notice.street,
        notice.postalCode,
        notice.city,
        notice.countryCode,
        notice.email,
        notice.manufacturerName,
        notice.manufacturerAddress,
        notice.manufacturerContact,
        notice.productIdentifier,
        notice.safetyWarnings,
      );
    }
  }
  return parts.join("\n");
}
