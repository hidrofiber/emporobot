import { sampleCatalog } from "@/data/sample-catalog";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { isSampleListing } from "@/lib/indexing";
import type { TraderNotice } from "@/lib/traders/fields";

/**
 * Fictional homepage catalog.
 *
 * P2 (seeded listings) is not on main. `getHomeCatalog()` is the seam:
 * keep `HomeCatalog` and swap this module's body for the seed loader.
 * Beispielhinweise hängen an Beispiel-IDs im Katalog, nicht am Feld kind.
 * Names, prices and places are invented. No real brands.
 */

export const CONDITION_ORDER = [
  "new",
  "like_new",
  "good_used",
  "used_visible_wear",
  "for_parts",
] as const;

export type ConditionCode = (typeof CONDITION_ORDER)[number];

export type ArtId =
  | "humanoid"
  | "arm"
  | "service"
  | "household"
  | "drone"
  | "cobot"
  | "quadruped"
  | "amr";

export type SpecKey =
  | "height"
  | "payload"
  | "usefulLoad"
  | "hours"
  | "reach"
  | "flight"
  | "radio"
  | "runtime"
  | "battery"
  | "sensors"
  | "axes";

export type ShippingKey = "eu" | "pickup_freight" | "worldwide" | "pickup" | "both";

export type SellerType = "privat" | "haendler";

export type Spec =
  | { kind: "measure"; key: SpecKey; amount: number; unit: string; digits?: number }
  | { kind: "text"; key: SpecKey; text: string };

export type SampleListing = {
  id: string;
  title: string;
  category: CategoryId;
  sellerType: SellerType;
  vatMode?: "private_no_vat" | "plus_vat";
  condition: ConditionCode;
  specs: Spec[];
  priceMajor: number;
  priceCurrency: string;
  approxEurMajor: number | null;
  country: string;
  city: string;
  shipping: ShippingKey;
  art: ArtId;
  highlight?: boolean;
  saved?: boolean;
  forParts?: boolean;
  minutesAgo?: number;
  sellerName?: string;
  blurbDe?: string;
  blurbEn?: string;
  defectsDe?: string | null;
  defectsEn?: string | null;
  customsDe?: string | null;
  customsEn?: string | null;
  image?: string;
  traderNotice?: TraderNotice;
};

export type SuggestionGroupId = "categories" | "makers" | "queries";

export type SampleSuggestion = {
  id: string;
  group: SuggestionGroupId;
  keywords: string[];
  labelDe: string;
  labelEn: string;
  pathDe?: string;
  pathEn?: string;
  count?: number;
};

export type HomeCatalog = {
  source: "sample" | "seed";
  categories: { id: CategoryId; count: number; art: ArtId }[];
  recommended: SampleListing[];
  fresh: SampleListing[];
  suggestions: SampleSuggestion[];
  popular: { id: string; query: string }[];
};

const measure = (
  key: SpecKey,
  amount: number,
  unit: string,
  digits?: number,
): Spec => ({ kind: "measure", key, amount, unit, ...(digits ? { digits } : {}) });

const text = (key: SpecKey, value: string): Spec => ({ kind: "text", key, text: value });

export const SAMPLE_CATALOG: HomeCatalog = {
  source: "sample",
  categories: [
    { id: "humanoid", count: 1240, art: "humanoid" },
    { id: "industrial", count: 5870, art: "arm" },
    { id: "service", count: 2310, art: "service" },
    { id: "home", count: 1960, art: "household" },
    { id: "drone", count: 1100, art: "drone" },
  ],
  recommended: [
    {
      id: "kairo-h2",
      title: "Kairo H2 Assist",
      category: "humanoid",
      sellerType: "haendler",
      condition: "like_new",
      specs: [measure("height", 1.62, "m", 2), measure("payload", 12, "kg"), measure("hours", 140, "h")],
      priceMajor: 38500,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "DE",
      city: "Berlin",
      shipping: "eu",
      art: "humanoid",
      highlight: true,
    },
    {
      id: "nordarm-r6",
      title: "Nordarm R6-900 Knickarm",
      category: "industrial",
      sellerType: "haendler",
      condition: "good_used",
      specs: [measure("payload", 8, "kg"), measure("reach", 900, "mm"), measure("hours", 6200, "h")],
      priceMajor: 14900,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "DE",
      city: "Stuttgart",
      shipping: "pickup_freight",
      art: "arm",
      saved: true,
    },
    {
      id: "vektor-q4",
      title: "Vektor Q4 Survey",
      category: "drone",
      sellerType: "haendler",
      condition: "new",
      specs: [measure("flight", 42, "min"), measure("usefulLoad", 1.2, "kg", 1), measure("radio", 8, "km")],
      priceMajor: 4280,
      priceCurrency: "USD",
      approxEurMajor: 3950,
      country: "US",
      city: "Austin",
      shipping: "worldwide",
      art: "drone",
    },
    {
      id: "lumo-s1",
      title: "Lumo S1 Servierroboter",
      category: "service",
      sellerType: "privat",
      condition: "used_visible_wear",
      specs: [measure("payload", 20, "kg"), measure("runtime", 10, "h"), measure("hours", 2800, "h")],
      priceMajor: 3900,
      priceCurrency: "GBP",
      approxEurMajor: 4610,
      country: "GB",
      city: "Manchester",
      shipping: "pickup",
      art: "service",
    },
    {
      id: "domi-care-3",
      title: "Domi Care 3 Haushaltshelfer",
      category: "home",
      sellerType: "privat",
      condition: "like_new",
      specs: [measure("battery", 3, "h"), text("sensors", "LiDAR"), measure("hours", 210, "h")],
      priceMajor: 1190,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "AT",
      city: "Wien",
      shipping: "eu",
      art: "household",
    },
    {
      id: "arca-c5",
      title: "Arca C5 Cobot",
      category: "industrial",
      sellerType: "haendler",
      condition: "new",
      specs: [measure("payload", 5, "kg"), measure("reach", 850, "mm"), text("axes", "6")],
      priceMajor: 2350000,
      priceCurrency: "JPY",
      approxEurMajor: 14300,
      country: "JP",
      city: "Osaka",
      shipping: "worldwide",
      art: "cobot",
    },
    {
      id: "tessel-q",
      title: "Tessel Q Inspektionsroboter",
      category: "service",
      sellerType: "haendler",
      condition: "good_used",
      specs: [measure("payload", 14, "kg"), measure("runtime", 2, "h"), measure("hours", 640, "h")],
      priceMajor: 52000,
      priceCurrency: "CHF",
      approxEurMajor: 55400,
      country: "CH",
      city: "Zürich",
      shipping: "both",
      art: "quadruped",
      saved: true,
    },
    {
      id: "nordarm-r12",
      title: "Nordarm R12 Palettierer",
      category: "industrial",
      sellerType: "privat",
      condition: "for_parts",
      specs: [measure("payload", 120, "kg"), measure("reach", 2550, "mm"), measure("hours", 31000, "h")],
      priceMajor: 2400,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "NL",
      city: "Rotterdam",
      shipping: "pickup",
      art: "arm",
      forParts: true,
    },
    {
      id: "aero-lift-8",
      title: "Aero Lift 8 Transportdrohne",
      category: "drone",
      sellerType: "haendler",
      condition: "used_visible_wear",
      specs: [measure("usefulLoad", 15, "kg"), measure("flight", 25, "min"), measure("hours", 380, "h")],
      priceMajor: 9800,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "FR",
      city: "Lyon",
      shipping: "eu",
      art: "drone",
    },
  ],
  fresh: [
    {
      id: "arca-c10",
      title: "Arca C10 Cobot",
      category: "industrial",
      sellerType: "haendler",
      condition: "like_new",
      specs: [],
      priceMajor: 19900,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "AT",
      city: "Linz",
      shipping: "eu",
      art: "cobot",
      minutesAgo: 8,
    },
    {
      id: "vektor-q2",
      title: "Vektor Q2 Mini",
      category: "drone",
      sellerType: "privat",
      condition: "good_used",
      specs: [],
      priceMajor: 1150,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "BE",
      city: "Gent",
      shipping: "eu",
      art: "drone",
      minutesAgo: 21,
    },
    {
      id: "lumo-s2",
      title: "Lumo S2 Servierroboter",
      category: "service",
      sellerType: "haendler",
      condition: "new",
      specs: [],
      priceMajor: 8900,
      priceCurrency: "EUR",
      approxEurMajor: null,
      country: "DE",
      city: "Hamburg",
      shipping: "eu",
      art: "service",
      minutesAgo: 34,
    },
    {
      id: "kairo-h1",
      title: "Kairo H1 Forschungsplattform",
      category: "humanoid",
      sellerType: "privat",
      condition: "used_visible_wear",
      specs: [],
      priceMajor: 21000,
      priceCurrency: "SEK",
      approxEurMajor: 1840,
      country: "SE",
      city: "Göteborg",
      shipping: "eu",
      art: "humanoid",
      minutesAgo: 52,
    },
  ],
  suggestions: [
    {
      id: "sg-knickarm",
      group: "categories",
      keywords: ["roboterarm", "knickarm", "arm"],
      labelDe: "Roboterarme",
      labelEn: "Robot arms",
      pathDe: "in Industrie › Knickarm",
      pathEn: "in Industrial › articulated",
      count: 128,
    },
    {
      id: "sg-cobots",
      group: "categories",
      keywords: ["roboterarm", "cobot", "arm"],
      labelDe: "Roboterarme",
      labelEn: "Robot arms",
      pathDe: "in Industrie › Cobots",
      pathEn: "in Industrial › cobots",
      count: 64,
    },
    {
      id: "sg-scara",
      group: "categories",
      keywords: ["roboterarm", "scara", "roboter"],
      labelDe: "Scara-Roboter",
      labelEn: "SCARA robots",
      pathDe: "in Industrie",
      pathEn: "in Industrial",
      count: 31,
    },
    {
      id: "sg-nordarm",
      group: "makers",
      keywords: ["roboterarm", "nordarm", "knickarm"],
      labelDe: "Nordarm · Knickarm",
      labelEn: "Nordarm · articulated arm",
      count: 46,
    },
    {
      id: "sg-arca",
      group: "makers",
      keywords: ["roboterarm", "arca", "cobot"],
      labelDe: "Arca Robotics · Cobots",
      labelEn: "Arca Robotics · cobots",
      count: 38,
    },
    {
      id: "sg-taktor",
      group: "makers",
      keywords: ["roboterarm", "taktor", "scara"],
      labelDe: "Taktor · Scara",
      labelEn: "Taktor · SCARA",
      count: 17,
    },
    {
      id: "sg-axes",
      group: "queries",
      keywords: ["roboterarm", "achsen", "axes"],
      labelDe: "roboterarm 6 achsen",
      labelEn: "robot arm 6 axes",
    },
    {
      id: "sg-payload",
      group: "queries",
      keywords: ["roboterarm", "traglast", "payload"],
      labelDe: "roboterarm gebraucht 10 kg traglast",
      labelEn: "used robot arm 10 kg payload",
    },
    {
      id: "sg-control",
      group: "queries",
      keywords: ["roboterarm", "steuerung", "controller"],
      labelDe: "roboterarm mit steuerung",
      labelEn: "robot arm with controller",
    },
    {
      id: "sg-service",
      group: "categories",
      keywords: ["servier", "serving", "service"],
      labelDe: "Service",
      labelEn: "Service",
      pathDe: "Servierroboter",
      pathEn: "Serving robots",
      count: 2310,
    },
    {
      id: "sg-drone",
      group: "categories",
      keywords: ["drohne", "drone", "vermessung", "survey"],
      labelDe: "Drohnen",
      labelEn: "Drones",
      pathDe: "Vermessung",
      pathEn: "Survey",
      count: 1100,
    },
    {
      id: "sg-humanoid",
      group: "categories",
      keywords: ["humanoid", "forschung", "research"],
      labelDe: "Humanoide",
      labelEn: "Humanoids",
      pathDe: "Forschung",
      pathEn: "Research",
      count: 1240,
    },
  ],
  popular: [
    { id: "cobot", query: "Cobot" },
    { id: "service", query: "Servierroboter" },
    { id: "survey", query: "Vermessungsdrohne" },
    { id: "humanoid", query: "Humanoid Forschung" },
  ],
};

const ART_FOR: Record<CategoryId, ArtId> = {
  humanoid: "humanoid",
  industrial: "arm",
  service: "service",
  home: "household",
  drone: "drone",
};

type SeedRow = (typeof sampleCatalog.listings)[number];

function exponentOf(code: string) {
  const table = sampleCatalog.currencies as Record<string, { readonly exponent: number }>;
  return table[code]?.exponent ?? 2;
}

export function publishedSeedListings() {
  return sampleCatalog.listings.filter((row) => row.status === "published");
}

/** True, solange die mitgelieferte Datendatei Beispielinserate enthält. Die Leiste folgt catalogMode. */
export function isExampleCatalog() {
  return publishedSeedListings().some((row) => isSampleListing(row.id));
}

function sampleNumber(id: string, spread: number, floor: number) {
  const slice = id.replace(/\D/g, "").slice(-4);
  return floor + (Number(slice) % spread);
}

export function seedToListing(row: SeedRow): SampleListing {
  const category = row.categorySlug as CategoryId;
  const condition = row.conditionCode as ConditionCode;
  const hours = Number(row.descriptionDe.match(/:\s*(\d+)/)?.[1]);
  const specs: Spec[] = [];
  if (category === "industrial" || category === "service" || category === "humanoid") {
    specs.push({ kind: "measure", key: "payload", amount: sampleNumber(row.id, 16, 3), unit: "kg" });
  }
  if (category === "industrial") {
    specs.push({ kind: "measure", key: "reach", amount: sampleNumber(row.id, 12, 4) * 100, unit: "mm" });
  }
  if (category === "humanoid") {
    specs.push({
      kind: "measure",
      key: "height",
      amount: Math.round((12 + sampleNumber(row.id, 8, 0)) ) / 10,
      unit: "m",
      digits: 1,
    });
  }
  if (category === "service" || category === "home") {
    specs.push({ kind: "measure", key: category === "home" ? "battery" : "runtime", amount: sampleNumber(row.id, 8, 2), unit: "h" });
  }
  if (category === "drone") {
    specs.push({ kind: "measure", key: "flight", amount: sampleNumber(row.id, 30, 12), unit: "min" });
    specs.push({ kind: "measure", key: "payload", amount: sampleNumber(row.id, 12, 1), unit: "kg" });
  }
  if (Number.isFinite(hours) && hours > 0) {
    specs.push({ kind: "measure", key: "hours", amount: hours, unit: "h" });
  }
  specs.splice(3);
  const major = row.priceAmountMinor / 10 ** exponentOf(row.priceCurrency);
  const rate = sampleCatalog.fx.rates.find((item) => item.base === "EUR" && item.quote === row.priceCurrency);
  const approx = row.priceCurrency !== "EUR" && rate ? Math.round(major / Number(rate.rate)) : null;
  return {
    id: row.id,
    title: row.title,
    category,
    sellerType: row.sellerType === "haendler" ? "haendler" : "privat",
    vatMode: row.vatMode === "plus_vat" ? "plus_vat" : "private_no_vat",
    condition,
    specs,
    priceMajor: major,
    priceCurrency: row.priceCurrency,
    approxEurMajor: approx,
    country: row.country,
    city: row.city,
    shipping: row.customsNoteDe ? "worldwide" : "eu",
    art: ART_FOR[category] ?? "arm",
    forParts: condition === "for_parts",
    sellerName: row.sellerName,
    blurbDe: row.descriptionDe,
    blurbEn: row.descriptionEn,
    defectsDe: row.knownDefectsDe,
    defectsEn: row.knownDefectsEn,
    customsDe: row.customsNoteDe,
    customsEn: row.customsNoteEn,
    image: row.image,
    traderNotice: "traderNotice" in row ? row.traderNotice : undefined,
  };
}

export function getHomeCatalog(): HomeCatalog {
  const published = publishedSeedListings().map(seedToListing);
  const suggestions = published.slice(0, 8).map((listing) => ({
    id: listing.id,
    group: "queries" as const,
    keywords: listing.title.toLowerCase().split(/\s+/),
    labelDe: listing.title,
    labelEn: listing.title,
  }));
  return {
    source: "seed",
    categories: CATEGORY_ORDER.map((id) => ({
      id,
      count: published.filter((listing) => listing.category === id).length,
      art: ART_FOR[id],
    })),
    recommended: published.slice(0, 8).map((listing, index) => (index === 0 ? { ...listing, highlight: true } : listing)),
    fresh: published.slice(8, 12),
    suggestions,
    popular: published.slice(0, 4).map((listing) => ({
      id: listing.id,
      query: listing.title.split(" ")[0] ?? listing.title,
    })),
  };
}

export function conditionRank(code: ConditionCode) {
  return CONDITION_ORDER.indexOf(code) + 1;
}

export function formatAmount(locale: string, amount: number, digits = 0) {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export function formatSpec(spec: Spec, locale: string) {
  if (spec.kind === "text") return spec.text;
  return `${formatAmount(locale, spec.amount, spec.digits ?? 0)} ${spec.unit}`;
}

export function suggestionsFor(query: string, catalog: HomeCatalog = getHomeCatalog()) {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  return catalog.suggestions.filter((item) =>
    item.keywords.some((keyword) => keyword.includes(needle) || needle.includes(keyword)),
  );
}

export function catalogCategoryIds() {
  return getHomeCatalog().categories.map((category) => category.id);
}

export function assertCatalogCategories() {
  return catalogCategoryIds().every((id, index) => id === CATEGORY_ORDER[index]);
}
