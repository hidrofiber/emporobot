import {
  SAMPLE_AS_OF,
  SAMPLE_CATEGORIES,
  SAMPLE_CONDITIONS,
  SAMPLE_CURRENCIES,
  SAMPLE_FX_NOTICE,
  SAMPLE_FX_RATES,
  SAMPLE_FX_SOURCE,
  SAMPLE_LISTINGS,
  SAMPLE_SELLERS,
  SAMPLE_TRADER_NOTICES,
} from "./catalog.ts";

export function buildSnapshot() {
  const sellers = new Map(SAMPLE_SELLERS.map((row) => [row.id, row]));
  const categories = new Map(SAMPLE_CATEGORIES.map((row) => [row.slug, row]));
  const conditions = new Map(SAMPLE_CONDITIONS.map((row) => [row.code, row]));

  return {
    kind: "example" as const,
    generatedFrom: "db/seed/catalog.ts",
    fx: {
      asOf: SAMPLE_AS_OF,
      source: SAMPLE_FX_SOURCE,
      notice: SAMPLE_FX_NOTICE,
      rates: SAMPLE_FX_RATES.map((row) => ({
        id: row.id,
        base: row.base,
        quote: row.quote,
        rate: row.rate,
      })),
    },
    currencies: Object.fromEntries(
      Object.entries(SAMPLE_CURRENCIES).map(([code, exponent]) => [code, { exponent }]),
    ),
    categories: SAMPLE_CATEGORIES.map((row) => ({
      id: row.id,
      slug: row.slug,
      nameDe: row.nameDe,
      nameEn: row.nameEn,
    })),
    conditions: SAMPLE_CONDITIONS.map((row) => ({
      id: row.id,
      code: row.code,
      labelDe: row.labelDe,
      labelEn: row.labelEn,
      criteriaDe: row.criteriaDe,
      criteriaEn: row.criteriaEn,
      sortOrder: row.sortOrder,
    })),
    sellers: SAMPLE_SELLERS.map((row) => ({
      id: row.id,
      displayName: row.displayName,
      sellerType: row.sellerType,
      country: row.country,
      locale: row.locale,
      displayCurrency: row.displayCurrency,
    })),
    listings: SAMPLE_LISTINGS.filter((row) => row.status === "published").map((row) => {
      const seller = sellers.get(row.sellerId);
      const category = categories.get(row.category);
      const condition = conditions.get(row.condition);
      if (!seller || !category || !condition) {
        throw new Error(`Listing ${row.title} is missing a reference.`);
      }
      return {
        id: row.id,
        title: row.title,
        descriptionDe: row.descriptionDe,
        descriptionEn: row.descriptionEn,
        categorySlug: category.slug,
        categoryDe: category.nameDe,
        categoryEn: category.nameEn,
        conditionCode: condition.code,
        conditionDe: condition.labelDe,
        conditionEn: condition.labelEn,
        offerType: row.offerType,
        priceAmountMinor: row.priceAmountMinor,
        priceCurrency: row.currency,
        country: row.country,
        city: row.city,
        sellerId: seller.id,
        sellerName: seller.displayName,
        sellerType: seller.sellerType,
        vatMode: row.vatMode,
        image: row.imagePath,
        knownDefectsDe: row.knownDefectsDe,
        knownDefectsEn: row.knownDefectsEn,
        customsNoteDe: row.customsNoteDe,
        customsNoteEn: row.customsNoteEn,
        status: row.status,
        ...(SAMPLE_TRADER_NOTICES[row.n as keyof typeof SAMPLE_TRADER_NOTICES]
          ? { traderNotice: SAMPLE_TRADER_NOTICES[row.n as keyof typeof SAMPLE_TRADER_NOTICES] }
          : {}),
      };
    }),
  };
}

export function renderSnapshotModule() {
  const json = JSON.stringify(buildSnapshot(), null, 2);
  return `// Erzeugt aus db/seed/catalog.ts. Nicht von Hand ändern.\n// Beispielhinweise folgen den IDs in listings, nicht dem Feld kind.\nexport const sampleCatalog = ${json} as const;\n`;
}
