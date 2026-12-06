import { isCategoryId, type CategoryId } from "@/lib/catalog";
import { listingPublicSlug } from "@/lib/listing-path";
import { formatListingPrice, type VatMode } from "@/lib/listings/form";
import { CONDITION_ORDER, type ConditionCode } from "@/lib/sample-catalog";
import { getBasePath } from "@/lib/site";

export type AccountType = "private" | "dealer";
export type OfferType = "new" | "used";
export type LiveSort = "newest" | "price_asc" | "price_desc";

export type PublicSeller = {
  userId: string;
  displayName: string;
  accountType: AccountType;
  companyName: string | null;
  vatId: string | null;
  countryCode: string;
  city: string | null;
};

export type LiveImage = {
  url: string;
  isCover: boolean;
  sortOrder: number;
};

export type LiveListing = {
  id: string;
  title: string;
  description: string;
  manufacturer: string;
  model: string;
  category: CategoryId;
  offerType: OfferType;
  condition: ConditionCode;
  priceAmountMinor: number;
  priceCurrency: string;
  priceOnRequest: boolean;
  negotiable: boolean;
  vatMode: VatMode;
  country: string;
  city: string;
  createdAt: string;
  payload: string;
  reachRuntime: string;
  year: number | null;
  operatingHours: number | null;
  defects: string;
  seller: PublicSeller;
  images: LiveImage[];
};

export type LiveQuery = {
  q: string;
  category: CategoryId | null;
  offerType: OfferType | null;
  conditions: ConditionCode[];
  country: string | null;
  priceMin: number | null;
  priceMax: number | null;
  seller: AccountType | null;
  sort: LiveSort;
};

/** Dieselbe Spaltenliste wie der öffentliche Katalog-Client. Keine privaten Felder. */
export const PUBLIC_CATALOG_LIMIT = 200;

export const PUBLIC_LISTING_COLUMNS = [
  "id",
  "seller_id",
  "title",
  "description",
  "manufacturer",
  "model",
  "offer_type",
  "condition_code",
  "price_amount_minor",
  "price_currency",
  "price_on_request",
  "negotiable",
  "vat_mode",
  "location_country",
  "location_city",
  "created_at",
  "payload",
  "reach_runtime",
  "year",
  "operating_hours",
  "defects_disclosure",
  "known_defects",
  "categories(slug)",
  "listing_images(storage_path,is_cover,position)",
].join(",");

export const EMPTY_LIVE_QUERY: LiveQuery = {
  q: "",
  category: null,
  offerType: null,
  conditions: [],
  country: null,
  priceMin: null,
  priceMax: null,
  seller: null,
  sort: "newest",
};

const LISTING_SLUG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORAGE_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpe?g|png|webp)$/i;

export function catalogMode(configured: boolean): "live" | "sample" {
  return configured ? "live" : "sample";
}

/** Live listings never fall back to sample rows. Sample mode never returns live rows. */
export function visibleCatalogIds(mode: "live" | "sample", liveIds: readonly string[], sampleIds: readonly string[]) {
  return mode === "live" ? [...liveIds] : [...sampleIds];
}

export function listingSlugFromLocation(pathname: string, search: string): string | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const fromQuery = normalizeSlug(params.get("slug"));
  if (fromQuery) return fromQuery;
  const match = pathname.match(/\/angebot\/([^/]+)\/?$/);
  if (!match?.[1] || match[1] === "index.html") return null;
  try {
    return normalizeSlug(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

/** Karten verlinken die lesbare Slug-URL. Ohne Titel bleibt die Query-Form der Fallback. */
export function liveListingPath(id: string, title?: string): string | null {
  const safe = normalizeSlug(id);
  if (!safe) return null;
  if (!title?.trim()) return `/angebot/?slug=${safe}`;
  return `/angebot/${listingPublicSlug(title, safe)}`;
}

export function localePath(locale: string, path: string) {
  const base = getBasePath();
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const withSlash = suffix.endsWith("/") ? suffix : `${suffix}/`;
  return `${base}/${locale}${withSlash}`;
}

function normalizeSlug(value: string | null | undefined) {
  const slug = value?.trim().toLowerCase() ?? "";
  return LISTING_SLUG.test(slug) ? slug : null;
}

export function listingImagePublicUrl(supabaseUrl: string, storagePath: string): string | null {
  const path = storagePath.trim();
  if (!STORAGE_PATH.test(path)) return null;
  let origin = "";
  try {
    const url = new URL(supabaseUrl);
    if (url.protocol !== "https:") return null;
    origin = url.origin;
  } catch {
    return null;
  }
  const encoded = path.split("/").map((part) => encodeURIComponent(part)).join("/");
  return `${origin}/storage/v1/object/public/listing-images/${encoded}`;
}

export function orderImages<T extends { isCover: boolean; sortOrder: number }>(images: readonly T[]): T[] {
  return [...images].sort((left, right) => Number(right.isCover) - Number(left.isCover) || left.sortOrder - right.sortOrder);
}

export function sellerHeading(seller: PublicSeller) {
  if (seller.accountType === "dealer") return seller.companyName?.trim() || seller.displayName;
  return seller.displayName;
}

export function sellerLocation(seller: PublicSeller, listingCity: string, listingCountry: string) {
  const city = seller.city?.trim() || listingCity.trim();
  const country = seller.countryCode.trim() || listingCountry.trim();
  return [city, country].filter(Boolean).join(", ");
}

export function formatLivePrice(
  locale: "de" | "en",
  listing: Pick<LiveListing, "priceAmountMinor" | "priceCurrency" | "priceOnRequest" | "negotiable">,
  labels: { onRequest: string; negotiable: string },
) {
  if (listing.priceOnRequest) return labels.onRequest;
  const amount = formatListingPrice(locale, listing.priceAmountMinor / 100, listing.priceCurrency.trim().toUpperCase());
  if (listing.negotiable) return `${amount}, ${labels.negotiable}`;
  return amount;
}

export function parseLiveQuery(params: URLSearchParams, lockedCategory: CategoryId | null = null): LiveQuery {
  const categoryValue = params.get("kategorie") ?? "";
  const offer = params.get("angebot");
  const country = (params.get("land") ?? "").trim().toUpperCase();
  const seller = normalizeSeller(params.get("anbieter"));
  const sort = params.get("sort");
  return {
    q: (params.get("q") ?? "").trim().slice(0, 120),
    category: lockedCategory ?? (isCategoryId(categoryValue) ? categoryValue : null),
    offerType: offer === "new" || offer === "used" ? offer : null,
    conditions: uniqueConditions(params.getAll("zustand")),
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    priceMin: parseMajor(params.get("preis_min")),
    priceMax: parseMajor(params.get("preis_max")),
    seller,
    sort: sort === "price_asc" || sort === "price_desc" ? sort : "newest",
  };
}

function normalizeSeller(value: string | null): AccountType | null {
  if (value === "private" || value === "privat") return "private";
  if (value === "dealer" || value === "haendler") return "dealer";
  return null;
}

function uniqueConditions(values: string[]): ConditionCode[] {
  const found: ConditionCode[] = [];
  for (const value of values.join(",").split(",")) {
    const code = value.trim();
    if ((CONDITION_ORDER as readonly string[]).includes(code) && !found.includes(code as ConditionCode)) {
      found.push(code as ConditionCode);
    }
  }
  return found;
}

function parseMajor(value: string | null) {
  const trimmed = value?.trim().replace(",", ".") ?? "";
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return amount;
}

export function applyLiveQuery(listings: readonly LiveListing[], query: LiveQuery): LiveListing[] {
  const filtered = listings.filter((listing) => matchesLiveQuery(listing, query));
  const sorted = [...filtered];
  sorted.sort((left, right) => compareLive(left, right, query.sort));
  return sorted;
}

export function matchesLiveQuery(listing: LiveListing, query: LiveQuery) {
  if (query.category && listing.category !== query.category) return false;
  if (query.offerType && listing.offerType !== query.offerType) return false;
  if (query.conditions.length > 0 && !query.conditions.includes(listing.condition)) return false;
  if (query.country && listing.country.toUpperCase() !== query.country) return false;
  if (query.seller && listing.seller.accountType !== query.seller) return false;
  if (!textMatches(listing, query.q)) return false;
  if (query.priceMin != null || query.priceMax != null) {
    if (listing.priceOnRequest) return false;
    const major = listing.priceAmountMinor / 100;
    if (query.priceMin != null && major < query.priceMin) return false;
    if (query.priceMax != null && major > query.priceMax) return false;
  }
  return true;
}

export function textMatches(listing: LiveListing, query: string) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = [listing.title, listing.manufacturer, listing.model, listing.city, listing.country]
    .join("\n")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function compareLive(left: LiveListing, right: LiveListing, sort: LiveSort) {
  if (sort === "newest") return right.createdAt.localeCompare(left.createdAt) || left.id.localeCompare(right.id);
  const leftPrice = left.priceOnRequest ? null : left.priceAmountMinor;
  const rightPrice = right.priceOnRequest ? null : right.priceAmountMinor;
  if (leftPrice == null && rightPrice == null) return left.id.localeCompare(right.id);
  if (leftPrice == null) return 1;
  if (rightPrice == null) return -1;
  const delta = sort === "price_asc" ? leftPrice - rightPrice : rightPrice - leftPrice;
  return delta || left.id.localeCompare(right.id);
}

export function mapPublicCatalog(rows: readonly unknown[], sellers: readonly unknown[], supabaseUrl: string): LiveListing[] {
  const bySeller = new Map<string, PublicSeller>();
  for (const seller of sellers) {
    const mapped = mapSeller(seller);
    if (mapped) bySeller.set(mapped.userId, mapped);
  }
  const listings: LiveListing[] = [];
  for (const row of rows) {
    const listing = mapListing(row, bySeller, supabaseUrl);
    if (listing) listings.push(listing);
  }
  return listings;
}

function mapSeller(value: unknown): PublicSeller | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const userId = normalizeSlug(text(row.user_id));
  const accountType = row.account_type === "dealer" ? "dealer" : row.account_type === "private" ? "private" : null;
  const displayName = text(row.display_name).trim();
  const countryCode = text(row.country_code).trim().toUpperCase();
  if (!userId || !accountType || !displayName || !/^[A-Z]{2}$/.test(countryCode)) return null;
  return {
    userId,
    displayName,
    accountType,
    companyName: accountType === "dealer" ? textOrNull(row.company_name) : null,
    vatId: accountType === "dealer" ? textOrNull(row.vat_id) : null,
    countryCode,
    city: textOrNull(row.city),
  };
}

function mapListing(value: unknown, sellers: Map<string, PublicSeller>, supabaseUrl: string): LiveListing | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = normalizeSlug(text(row.id));
  const seller = sellers.get(normalizeSlug(text(row.seller_id)) ?? "");
  const categoryValue = categorySlug(row.categories);
  const condition = text(row.condition_code);
  const offerType = row.offer_type === "new" ? "new" : row.offer_type === "used" ? "used" : null;
  const title = text(row.title).trim();
  const createdAt = text(row.created_at);
  const price = Number(row.price_amount_minor);
  const currency = text(row.price_currency).trim().toUpperCase();
  if (!id || !seller || !categoryValue || !isCondition(condition) || !offerType || !title) return null;
  if (!Number.isSafeInteger(price) || price < 0 || !/^[A-Z]{3}$/.test(currency)) return null;
  if (!createdAt) return null;
  return {
    id,
    title,
    description: text(row.description),
    manufacturer: text(row.manufacturer),
    model: text(row.model),
    category: categoryValue,
    offerType,
    condition,
    priceAmountMinor: price,
    priceCurrency: currency,
    priceOnRequest: row.price_on_request === true,
    negotiable: row.negotiable === true,
    vatMode: vatModeOf(row.vat_mode),
    country: text(row.location_country).trim().toUpperCase(),
    city: text(row.location_city).trim(),
    createdAt,
    payload: text(row.payload),
    reachRuntime: text(row.reach_runtime),
    year: integerOrNull(row.year),
    operatingHours: integerOrNull(row.operating_hours),
    defects: text(row.defects_disclosure) || text(row.known_defects),
    seller,
    images: orderImages(mapImages(row.listing_images, supabaseUrl)),
  };
}

function mapImages(value: unknown, supabaseUrl: string): LiveImage[] {
  if (!Array.isArray(value)) return [];
  const images: LiveImage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const url = listingImagePublicUrl(supabaseUrl, text(row.storage_path));
    if (!url) continue;
    const sortOrder = Number(row.position);
    images.push({
      url,
      isCover: row.is_cover === true,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
    });
  }
  return images;
}

function categorySlug(value: unknown): CategoryId | null {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== "object") return null;
  const slug = text((row as { slug?: unknown }).slug);
  return isCategoryId(slug) ? slug : null;
}

function isCondition(value: string): value is ConditionCode {
  return (CONDITION_ORDER as readonly string[]).includes(value);
}

function vatModeOf(value: unknown): VatMode {
  return value === "plus_vat" || value === "margin_scheme" || value === "private_no_vat" ? value : "private_no_vat";
}

function text(value: unknown) {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function textOrNull(value: unknown) {
  const trimmed = text(value).trim();
  return trimmed ? trimmed : null;
}

function integerOrNull(value: unknown) {
  if (typeof value === "number" && Number.isSafeInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

export function categoryCounts(listings: readonly LiveListing[]): Record<CategoryId, number> {
  const counts = { humanoid: 0, industrial: 0, service: 0, home: 0, drone: 0 };
  for (const listing of listings) counts[listing.category] += 1;
  return counts;
}
