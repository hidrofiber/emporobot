import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { sampleCatalog } from "@/data/sample-catalog";
import {
  CONDITION_ORDER,
  type ConditionCode,
  type SampleListing,
  type ShippingKey,
  type Spec,
} from "@/lib/sample-catalog";

/** Offers per results page. One page hides the pager. */
export const SEARCH_PAGE_SIZE = 12;

export const SORT_KEYS = ["relevance", "price_asc", "price_desc", "newest"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

/** Shipping values the filter can express. `both` is not a choice of its own. */
export const SHIPPING_FILTERS = ["worldwide", "eu", "pickup", "pickup_freight"] as const;
export type ShippingFilter = (typeof SHIPPING_FILTERS)[number];

export type SearchDocument = {
  id: string;
  title: string;
  /** Sample brand: the first word of the title. The seed has no manufacturer column. */
  maker: string;
  category: CategoryId;
  categoryDe: string;
  categoryEn: string;
  descriptionDe: string;
  descriptionEn: string;
  condition: ConditionCode;
  payloadKg: number | null;
  /** Seller price converted with the fixed sample rates, or the EUR amount itself. */
  priceEur: number;
  shipping: ShippingKey;
  /** Lower numbers are older. The published seed order is the sample chronology. */
  order: number;
};

export type SearchState = {
  q: string;
  category: CategoryId | null;
  conditions: ConditionCode[];
  makers: string[];
  priceMin: number | null;
  priceMax: number | null;
  payloadMin: number | null;
  payloadMax: number | null;
  shipping: ShippingFilter | null;
  sort: SortKey;
  page: number;
};

export const EMPTY_SEARCH: SearchState = {
  q: "",
  category: null,
  conditions: [],
  makers: [],
  priceMin: null,
  priceMax: null,
  payloadMin: null,
  payloadMax: null,
  shipping: null,
  sort: "relevance",
  page: 1,
};

export type ActiveFilter =
  | { kind: "category"; id: CategoryId }
  | { kind: "condition"; code: ConditionCode }
  | { kind: "maker"; name: string }
  | { kind: "price" }
  | { kind: "payload" }
  | { kind: "shipping"; value: ShippingFilter };

export type MakerFacet = { name: string; count: number };
export type ShippingFacet = { value: ShippingFilter; count: number };

export type SearchResult<T extends SearchDocument> = {
  items: T[];
  total: number;
  page: number;
  pages: number;
  facets: {
    categories: Record<CategoryId, number>;
    conditions: Record<ConditionCode, number>;
    makers: MakerFacet[];
    shipping: ShippingFacet[];
  };
};

const CATEGORY_NAMES = new Map(sampleCatalog.categories.map((category) => [category.slug, category]));

export function makerFromTitle(title: string) {
  const token = title.trim().split(/\s+/)[0];
  return token || title.trim();
}

export function payloadKgOf(specs: readonly Spec[]) {
  for (const spec of specs) {
    if (spec.kind === "measure" && (spec.key === "payload" || spec.key === "usefulLoad")) return spec.amount;
  }
  return null;
}

export function toSearchDocument(listing: SampleListing, order: number): SearchDocument {
  const names = CATEGORY_NAMES.get(listing.category);
  return {
    id: listing.id,
    title: listing.title,
    maker: makerFromTitle(listing.title),
    category: listing.category,
    categoryDe: names?.nameDe ?? listing.category,
    categoryEn: names?.nameEn ?? listing.category,
    descriptionDe: listing.blurbDe ?? "",
    descriptionEn: listing.blurbEn ?? "",
    condition: listing.condition,
    payloadKg: payloadKgOf(listing.specs),
    priceEur: listing.approxEurMajor ?? listing.priceMajor,
    shipping: listing.shipping,
    order,
  };
}

function stripMarks(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function lower(value: string) {
  return value.toLocaleLowerCase("de-DE").replace(/ß/g, "ss");
}

/** Case-folded text. Umlauts collapse to the base letter (ä → a). */
export function foldLoose(value: string) {
  return stripMarks(lower(value));
}

/** Case-folded text. Umlauts expand to the digraph (ä → ae). */
export function foldDigraph(value: string) {
  return stripMarks(lower(value).replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"));
}

export function textMatches(haystack: string, query: string) {
  const looseNeedle = foldLoose(query);
  const digraphNeedle = foldDigraph(query);
  if (!looseNeedle && !digraphNeedle) return false;
  return foldLoose(haystack).includes(looseNeedle) || foldDigraph(haystack).includes(digraphNeedle);
}

function queryTokens(query: string) {
  return query.trim().split(/\s+/).filter(Boolean);
}

export function matchesQuery(doc: SearchDocument, query: string) {
  const parts = queryTokens(query);
  if (parts.length === 0) return true;
  const fields = [doc.title, doc.maker, doc.categoryDe, doc.categoryEn, doc.descriptionDe, doc.descriptionEn];
  return parts.every((part) => fields.some((field) => textMatches(field, part)));
}

function relevance(doc: SearchDocument, query: string) {
  const parts = queryTokens(query);
  if (parts.length === 0) return 0;
  const fields: [string, number][] = [
    [doc.title, 10],
    [doc.maker, 8],
    [doc.categoryDe, 6],
    [doc.categoryEn, 6],
    [doc.descriptionDe, 2],
    [doc.descriptionEn, 2],
  ];
  let total = 0;
  for (const token of parts) {
    let best = 0;
    const looseToken = foldLoose(token);
    const digraphToken = foldDigraph(token);
    for (const [field, weight] of fields) {
      if (!textMatches(field, token)) continue;
      const loose = foldLoose(field);
      const digraph = foldDigraph(field);
      const exact = loose === looseToken || digraph === digraphToken;
      const prefix = loose.startsWith(looseToken) || digraph.startsWith(digraphToken);
      const score = exact ? weight * 4 : prefix ? weight * 2 : weight;
      if (score > best) best = score;
    }
    total += best;
  }
  return total;
}

function isCategory(value: string): value is CategoryId {
  return (CATEGORY_ORDER as readonly string[]).includes(value);
}

function isSort(value: string): value is SortKey {
  return (SORT_KEYS as readonly string[]).includes(value);
}

function isShippingFilter(value: string): value is ShippingFilter {
  return (SHIPPING_FILTERS as readonly string[]).includes(value);
}

const PLAIN_PRICE = /^\d+$/;
const DE_GROUPED_PRICE = /^\d{1,3}(?:\.\d{3})+$/;
const EN_GROUPED_PRICE = /^\d{1,3}(?:,\d{3})+$/;

/**
 * Whole euros. Plain digits always count.
 * German thousand dots (`5.000`) and English thousand commas (`5,000`) count
 * when that locale is asked for. Without a locale both groupings count, so a
 * shared URL still parses. A decimal comma or dot is rejected.
 */
export function parsePriceParam(value: string | null, locale?: string) {
  if (value == null) return null;
  const trimmed = value.trim().replace(/[\s\u00a0\u202f]/g, "");
  if (!trimmed) return null;
  const allowDe = locale == null || locale.startsWith("de");
  const allowEn = locale == null || locale.startsWith("en");
  const grouped =
    (allowDe && DE_GROUPED_PRICE.test(trimmed)) || (allowEn && EN_GROUPED_PRICE.test(trimmed));
  if (!PLAIN_PRICE.test(trimmed) && !grouped) return null;
  const price = Number(trimmed.replace(/[.,]/g, ""));
  if (!Number.isSafeInteger(price)) return null;
  return price;
}

/** Kilograms. A comma or dot may separate up to two decimals. */
export function parsePayloadParam(value: string | null) {
  if (value == null) return null;
  const trimmed = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount)) return null;
  return amount;
}

function parsePage(value: string | null) {
  if (value == null) return 1;
  if (!/^[1-9]\d*$/.test(value.trim())) return 1;
  const page = Number(value);
  if (!Number.isSafeInteger(page)) return 1;
  return page;
}

function canonicalMaker(value: string, knownMakers: readonly string[]) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const loose = foldLoose(trimmed);
  const digraph = foldDigraph(trimmed);
  return knownMakers.find((name) => foldLoose(name) === loose || foldDigraph(name) === digraph) ?? null;
}

function readParams(input: URLSearchParams | string) {
  if (typeof input !== "string") return input;
  const query = input.startsWith("?") ? input.slice(1) : input;
  return new URLSearchParams(query);
}

/**
 * Reads the search URL. Unknown categories, conditions, shipping values,
 * sorts, makers and non-numeric bounds are dropped. Page falls back to 1.
 */
export function parseSearchParams(input: URLSearchParams | string, knownMakers: readonly string[] = []): SearchState {
  const params = readParams(input);
  const categoryValue = params.get("kategorie");
  const sortValue = params.get("sort");
  const shippingValue = params.get("versand");
  const conditions = CONDITION_ORDER.filter((code) => params.getAll("zustand").some((value) => value === code));
  const makers: string[] = [];
  for (const value of params.getAll("hersteller")) {
    const maker = canonicalMaker(value, knownMakers);
    if (maker && !makers.includes(maker)) makers.push(maker);
  }
  const query = (params.get("q") ?? "").trim().slice(0, 200);
  return {
    q: query,
    category: categoryValue && isCategory(categoryValue) ? categoryValue : null,
    conditions,
    makers,
    priceMin: parsePriceParam(params.get("preis_min")),
    priceMax: parsePriceParam(params.get("preis_max")),
    payloadMin: parsePayloadParam(params.get("traglast_min")),
    payloadMax: parsePayloadParam(params.get("traglast_max")),
    shipping: shippingValue && isShippingFilter(shippingValue) ? shippingValue : null,
    sort: sortValue && isSort(sortValue) ? sortValue : "relevance",
    page: parsePage(params.get("seite")),
  };
}

/** Query string for a search form. An empty term omits `q`; "all" omits `kategorie`. */
export function buildSearchQuery(q: string, category?: string | null) {
  const params = new URLSearchParams();
  const text = q.trim();
  if (text) params.set("q", text);
  if (category && category !== "all") params.set("kategorie", category);
  return params.toString();
}

/** Clamps `seite` onto the real result pages. Invalid or too-small pages are already 1. */
export function correctedSearchState(state: SearchState, total: number): SearchState {
  const pages = total > 0 ? Math.ceil(total / SEARCH_PAGE_SIZE) : 1;
  const page = Math.min(Math.max(1, state.page), pages);
  if (page === state.page) return state;
  return { ...state, page };
}

export function canonicalSearchQuery(raw: string, total: number, knownMakers: readonly string[] = []) {
  return serializeSearch(correctedSearchState(parseSearchParams(raw, knownMakers), total)).toString();
}

/** Catnav „Ersatzteile“: there is no parts category, only the for-parts grade. */
export function partsSearchQuery() {
  return serializeSearch({ ...EMPTY_SEARCH, conditions: ["for_parts"] }).toString();
}

export function serializeSearch(state: SearchState) {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.category) params.set("kategorie", state.category);
  for (const code of state.conditions) params.append("zustand", code);
  for (const maker of state.makers) params.append("hersteller", maker);
  if (state.priceMin != null) params.set("preis_min", String(state.priceMin));
  if (state.priceMax != null) params.set("preis_max", String(state.priceMax));
  if (state.payloadMin != null) params.set("traglast_min", String(state.payloadMin));
  if (state.payloadMax != null) params.set("traglast_max", String(state.payloadMax));
  if (state.shipping) params.set("versand", state.shipping);
  if (state.sort !== "relevance") params.set("sort", state.sort);
  if (state.page > 1) params.set("seite", String(state.page));
  return params;
}

export function activeFilters(state: SearchState): ActiveFilter[] {
  const filters: ActiveFilter[] = [];
  if (state.category) filters.push({ kind: "category", id: state.category });
  for (const code of state.conditions) filters.push({ kind: "condition", code });
  for (const name of state.makers) filters.push({ kind: "maker", name });
  if (state.priceMin != null || state.priceMax != null) filters.push({ kind: "price" });
  if (state.payloadMin != null || state.payloadMax != null) filters.push({ kind: "payload" });
  if (state.shipping) filters.push({ kind: "shipping", value: state.shipping });
  return filters;
}

export function countActiveFilters(state: SearchState) {
  return activeFilters(state).length;
}

export function withoutFilter(state: SearchState, filter: ActiveFilter): SearchState {
  const next: SearchState = { ...state, page: 1 };
  if (filter.kind === "category") next.category = null;
  if (filter.kind === "condition") next.conditions = state.conditions.filter((code) => code !== filter.code);
  if (filter.kind === "maker") next.makers = state.makers.filter((name) => foldLoose(name) !== foldLoose(filter.name));
  if (filter.kind === "price") {
    next.priceMin = null;
    next.priceMax = null;
  }
  if (filter.kind === "payload") {
    next.payloadMin = null;
    next.payloadMax = null;
  }
  if (filter.kind === "shipping") next.shipping = null;
  return next;
}

type OmitFacet = "category" | "condition" | "maker" | "shipping" | "none";

function matchesShipping(doc: SearchDocument, filter: ShippingFilter) {
  return doc.shipping === filter;
}

function matches(doc: SearchDocument, state: SearchState, omit: OmitFacet) {
  if (!matchesQuery(doc, state.q)) return false;
  if (omit !== "category" && state.category && doc.category !== state.category) return false;
  if (omit !== "condition" && state.conditions.length > 0 && !state.conditions.includes(doc.condition)) return false;
  if (omit !== "maker" && state.makers.length > 0 && !state.makers.some((name) => foldLoose(name) === foldLoose(doc.maker))) {
    return false;
  }
  if (state.priceMin != null && doc.priceEur < state.priceMin) return false;
  if (state.priceMax != null && doc.priceEur > state.priceMax) return false;
  if (state.payloadMin != null || state.payloadMax != null) {
    if (doc.payloadKg == null) return false;
    if (state.payloadMin != null && doc.payloadKg < state.payloadMin) return false;
    if (state.payloadMax != null && doc.payloadKg > state.payloadMax) return false;
  }
  if (omit !== "shipping" && state.shipping && !matchesShipping(doc, state.shipping)) return false;
  return true;
}

function compare(a: SearchDocument, b: SearchDocument, state: SearchState) {
  if (state.sort === "price_asc" || state.sort === "price_desc") {
    const diff = a.priceEur - b.priceEur;
    if (diff !== 0) return state.sort === "price_asc" ? diff : -diff;
  } else if (state.sort === "newest") {
    if (a.order !== b.order) return b.order - a.order;
  } else {
    const diff = relevance(b, state.q) - relevance(a, state.q);
    if (diff !== 0) return diff;
  }
  return a.order - b.order;
}

function categoryCounts(docs: readonly SearchDocument[], state: SearchState) {
  const rows = docs.filter((doc) => matches(doc, state, "category"));
  return Object.fromEntries(
    CATEGORY_ORDER.map((id) => [id, rows.filter((doc) => doc.category === id).length]),
  ) as Record<CategoryId, number>;
}

function conditionCounts(docs: readonly SearchDocument[], state: SearchState) {
  const rows = docs.filter((doc) => matches(doc, state, "condition"));
  return Object.fromEntries(
    CONDITION_ORDER.map((code) => [code, rows.filter((doc) => doc.condition === code).length]),
  ) as Record<ConditionCode, number>;
}

function makerCounts(docs: readonly SearchDocument[], state: SearchState): MakerFacet[] {
  const rows = docs.filter((doc) => matches(doc, state, "maker"));
  const counts = new Map<string, number>();
  for (const doc of rows) counts.set(doc.maker, (counts.get(doc.maker) ?? 0) + 1);
  for (const name of state.makers) {
    if (!counts.has(name)) counts.set(name, 0);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "de"));
}

function shippingCounts(docs: readonly SearchDocument[], state: SearchState): ShippingFacet[] {
  const rows = docs.filter((doc) => matches(doc, state, "shipping"));
  return SHIPPING_FILTERS.map((value) => ({
    value,
    count: rows.filter((doc) => matchesShipping(doc, value)).length,
  })).filter((item) => item.count > 0 || state.shipping === item.value);
}

export function applySearch<T extends SearchDocument>(docs: readonly T[], state: SearchState): SearchResult<T> {
  const matched = docs.filter((doc) => matches(doc, state, "none"));
  const sorted = [...matched].sort((a, b) => compare(a, b, state));
  const pages = sorted.length === 0 ? 0 : Math.ceil(sorted.length / SEARCH_PAGE_SIZE);
  const page = pages === 0 ? 1 : Math.min(state.page, pages);
  const start = (page - 1) * SEARCH_PAGE_SIZE;
  return {
    items: sorted.slice(start, start + SEARCH_PAGE_SIZE),
    total: sorted.length,
    page,
    pages,
    facets: {
      categories: categoryCounts(docs, state),
      conditions: conditionCounts(docs, state),
      makers: makerCounts(docs, state),
      shipping: shippingCounts(docs, state),
    },
  };
}

/** Page numbers for the pager. A single page returns nothing, so the pager stays hidden. */
export function pageWindow(current: number, pages: number): (number | "gap")[] {
  if (pages <= 1) return [];
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const wanted = new Set<number>([1, pages, current - 1, current, current + 1]);
  const sorted = [...wanted].filter((page) => page >= 1 && page <= pages).sort((a, b) => a - b);
  const window: (number | "gap")[] = [];
  for (const page of sorted) {
    const previous = window[window.length - 1];
    if (typeof previous === "number" && page - previous > 1) window.push("gap");
    window.push(page);
  }
  return window;
}

export function formatSearchNumber(locale: string, amount: number) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
