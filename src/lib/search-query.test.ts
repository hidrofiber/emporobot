import { expect, test } from "vitest";
import { publishedSeedListings, seedToListing } from "./sample-catalog";
import {
  EMPTY_SEARCH,
  SEARCH_PAGE_SIZE,
  activeFilters,
  applySearch,
  buildSearchQuery,
  canonicalSearchQuery,
  countActiveFilters,
  correctedSearchState,
  formatSearchNumber,
  pageWindow,
  parsePriceParam,
  parseSearchParams,
  partsSearchQuery,
  serializeSearch,
  textMatches,
  toSearchDocument,
  withoutFilter,
  type SearchDocument,
  type SearchState,
} from "./search-query";

function seedDocuments() {
  return publishedSeedListings().map((row, index) => toSearchDocument(seedToListing(row), index));
}

function collect<T extends SearchDocument>(docs: readonly T[], state: SearchState) {
  const first = applySearch(docs, state);
  const items = [...first.items];
  for (let page = 2; page <= first.pages; page += 1) {
    items.push(...applySearch(docs, { ...state, page }).items);
  }
  return { ...first, items };
}

function doc(partial: Partial<SearchDocument> & Pick<SearchDocument, "id">): SearchDocument {
  return {
    title: partial.id,
    maker: partial.id,
    category: "industrial",
    categoryDe: "Industrie",
    categoryEn: "Industrial",
    descriptionDe: "",
    descriptionEn: "",
    condition: "good_used",
    payloadKg: 5,
    priceEur: 1000,
    shipping: "eu",
    order: 0,
    ...partial,
  };
}

test("full text matches title, maker, category and description without case or umlauts", () => {
  expect(textMatches("Höhenkamm Flügel", "hoehenkamm")).toBe(true);
  expect(textMatches("Höhenkamm Flügel", "hohen")).toBe(true);
  expect(textMatches("Höhenkamm Flügel", "HÖHEN")).toBe(true);
  expect(textMatches("Drohnen", "drohne")).toBe(true);
  expect(textMatches("Drones", "DRONE")).toBe(true);

  const docs = seedDocuments();
  const drones = collect(docs, { ...EMPTY_SEARCH, q: "DROHNE" });
  expect(drones.total).toBe(3);
  expect(drones.items.every((item) => item.category === "drone")).toBe(true);

  const umlaut = collect(docs, { ...EMPTY_SEARCH, q: "hoehenkamm" });
  expect(umlaut.items.map((item) => item.title)).toEqual(["Höhenkamm Flügel"]);

  const germanDescription = collect(docs, { ...EMPTY_SEARCH, q: "Schramme" });
  expect(germanDescription.total).toBeGreaterThan(0);
  expect(germanDescription.items.every((item) => item.condition === "good_used")).toBe(true);

  const englishDescription = collect(docs, { ...EMPTY_SEARCH, q: "scuff" });
  expect(englishDescription.items.map((item) => item.id)).toEqual(germanDescription.items.map((item) => item.id));
});

test("filters combine and maker counts follow the other filters", () => {
  const docs = seedDocuments();
  const drones = applySearch(docs, { ...EMPTY_SEARCH, category: "drone" });
  expect(drones.facets.makers.map((item) => item.name).sort((a, b) => a.localeCompare(b, "de"))).toEqual(
    ["Dunstkahn", "Höhenkamm", "Schattenkiel"].sort((a, b) => a.localeCompare(b, "de")),
  );
  expect(drones.facets.makers.every((item) => item.count === 1)).toBe(true);
  expect(drones.facets.categories.drone).toBe(3);
  expect(drones.facets.conditions.new).toBe(1);

  const newer = collect(docs, { ...EMPTY_SEARCH, category: "drone", conditions: ["new"] });
  expect(newer.items.map((item) => item.title)).toEqual(["Dunstkahn Flügel"]);

  const none = applySearch(docs, { ...EMPTY_SEARCH, category: "drone", conditions: ["for_parts"] });
  expect(none.total).toBe(0);
  expect(none.pages).toBe(0);
  expect(none.items).toEqual([]);
});

test("price uses the sample euro conversion and payload ignores offers without a payload", () => {
  const docs = seedDocuments();
  for (const [index, row] of publishedSeedListings().entries()) {
    const listing = seedToListing(row);
    expect(docs[index]?.priceEur).toBe(listing.approxEurMajor ?? listing.priceMajor);
  }
  const foreign = docs.find((item) => item.title === "Silbernaht Schweißarm");
  expect(foreign).toBeTruthy();
  const eur = foreign?.priceEur ?? 0;
  expect(collect(docs, { ...EMPTY_SEARCH, priceMax: eur - 1 }).items.some((item) => item.id === foreign?.id)).toBe(false);
  expect(
    collect(docs, { ...EMPTY_SEARCH, priceMin: eur, priceMax: eur }).items.some((item) => item.id === foreign?.id),
  ).toBe(true);

  const mixed = [
    doc({ id: "heavy", payloadKg: 12, priceEur: 100 }),
    doc({ id: "light", payloadKg: 2, priceEur: 100 }),
    doc({ id: "none", payloadKg: null, category: "home", priceEur: 100 }),
  ];
  expect(collect(mixed, { ...EMPTY_SEARCH, payloadMin: 5 }).items.map((item) => item.id)).toEqual(["heavy"]);
  expect(collect(mixed, { ...EMPTY_SEARCH, payloadMin: 5, priceMax: 50 }).total).toBe(0);
});

test("sort orders by relevance, euro price and sample age", () => {
  const docs = seedDocuments();
  const prices = collect(docs, { ...EMPTY_SEARCH, sort: "price_asc" }).items.map((item) => item.priceEur);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  const descending = collect(docs, { ...EMPTY_SEARCH, sort: "price_desc" }).items.map((item) => item.priceEur);
  expect(descending).toEqual([...descending].sort((a, b) => b - a));
  expect(applySearch(docs, { ...EMPTY_SEARCH, sort: "newest" }).items[0]?.title).toBe("Höhenkamm Flügel");
  expect(applySearch(docs, { ...EMPTY_SEARCH, q: "Höhenkamm" }).items[0]?.title).toBe("Höhenkamm Flügel");
  expect(applySearch(docs, EMPTY_SEARCH).items.map((item) => item.order)).toEqual(
    Array.from({ length: SEARCH_PAGE_SIZE }, (_, index) => index),
  );
});

test("pagination clamps invalid pages and builds a window", () => {
  const docs = seedDocuments();
  expect(docs).toHaveLength(24);
  const second = applySearch(docs, { ...EMPTY_SEARCH, page: 2 });
  expect(second.pages).toBe(2);
  expect(second.page).toBe(2);
  expect(second.items).toHaveLength(12);
  expect(second.items[0]?.order).toBe(12);
  const overflow = applySearch(docs, { ...EMPTY_SEARCH, page: 99 });
  expect(overflow.page).toBe(2);
  expect(overflow.items).toHaveLength(12);
  expect(pageWindow(1, 1)).toEqual([]);
  expect(pageWindow(2, 2)).toEqual([1, 2]);
  expect(pageWindow(8, 15)).toEqual([1, "gap", 7, 8, 9, "gap", 15]);
});

test("url parsing drops invalid values and round-trips the rest", () => {
  const invalid = parseSearchParams(
    "q=%20%20&kategorie=Drone&zustand=mint&zustand=new&zustand=new&hersteller=Ghost&hersteller=dunstkahn&preis_min=-5&preis_max=5,50&traglast_min=5.000&traglast_max=&versand=teleport&sort=popular&seite=0",
    ["Dunstkahn", "Höhenkamm"],
  );
  expect(invalid).toEqual({ ...EMPTY_SEARCH, conditions: ["new"], makers: ["Dunstkahn"] });

  expect(parseSearchParams("traglast_min=1,5&traglast_max=20.5").payloadMin).toBe(1.5);
  expect(parseSearchParams("traglast_min=1,5&traglast_max=20.5").payloadMax).toBe(20.5);
  expect(parseSearchParams("seite=2").page).toBe(2);
  expect(parseSearchParams("seite=1.5").page).toBe(1);
  expect(parseSearchParams("seite=foo").page).toBe(1);
  expect(parseSearchParams("preis_min=abc").priceMin).toBeNull();
  expect(parseSearchParams("zustand=for_parts&zustand=new").conditions).toEqual(["new", "for_parts"]);

  const state = parseSearchParams(
    "q=Drohne&kategorie=drone&zustand=new&hersteller=Dunstkahn&preis_min=100&preis_max=5000&traglast_min=1&traglast_max=12&versand=worldwide&sort=price_desc&seite=2",
    ["Dunstkahn"],
  );
  expect(parseSearchParams(serializeSearch(state), ["Dunstkahn"])).toEqual(state);
  expect(countActiveFilters(state)).toBe(6);
  expect(activeFilters(state).map((filter) => filter.kind)).toEqual([
    "category",
    "condition",
    "maker",
    "price",
    "payload",
    "shipping",
  ]);
  const cleared = withoutFilter(state, { kind: "price" });
  expect(cleared.priceMin).toBeNull();
  expect(cleared.priceMax).toBeNull();
  expect(cleared.page).toBe(1);
  expect(countActiveFilters(cleared)).toBe(5);
});

test("price fields keep thousand dots in German and thousand commas in English", () => {
  expect(parsePriceParam("5.000", "de")).toBe(5000);
  expect(parsePriceParam("1.234.567", "de")).toBe(1234567);
  expect(parsePriceParam(" 5.000 ", "de")).toBe(5000);
  expect(parsePriceParam("5000", "de")).toBe(5000);
  expect(parsePriceParam("5,000", "de")).toBeNull();
  expect(parsePriceParam("5,50", "de")).toBeNull();
  expect(parsePriceParam("5.50", "de")).toBeNull();
  expect(parsePriceParam("5,000", "en")).toBe(5000);
  expect(parsePriceParam("12,400", "en")).toBe(12400);
  expect(parsePriceParam("5.000", "en")).toBeNull();
  expect(parsePriceParam("5.50", "en")).toBeNull();
  expect(parsePriceParam("5.000")).toBe(5000);
  expect(parsePriceParam("5,000")).toBe(5000);
  expect(parsePriceParam("5.000,00")).toBeNull();
  expect(parsePriceParam("-5")).toBeNull();
  expect(parseSearchParams("preis_min=5.000&preis_max=25.000")).toMatchObject({ priceMin: 5000, priceMax: 25000 });
  expect(parseSearchParams("preis_max=5,000").priceMax).toBe(5000);
  expect(partsSearchQuery()).toBe("zustand=for_parts");
});

test("search links keep q and category, and drop an empty term", () => {
  expect(buildSearchQuery(" Drohne ", "drone")).toBe("q=Drohne&kategorie=drone");
  expect(buildSearchQuery("arm", "all")).toBe("q=arm");
  expect(buildSearchQuery("   ", null)).toBe("");
  expect(buildSearchQuery("", "industrial")).toBe("kategorie=industrial");
});

test("out-of-range pages and invalid filters are rewritten to a canonical query", () => {
  expect(canonicalSearchQuery("seite=9999", 24)).toBe("seite=2");
  expect(canonicalSearchQuery("seite=0&kategorie=nope&zustand=mint", 24)).toBe("");
  expect(canonicalSearchQuery("seite=-4", 24)).toBe("");
  expect(canonicalSearchQuery("seite=foo&q=Drohne", 24)).toBe("q=Drohne");
  expect(canonicalSearchQuery("q=Drohne&seite=9999&kategorie=drone", 3)).toBe("q=Drohne&kategorie=drone");
  expect(canonicalSearchQuery("seite=2&q=Drohne", 24)).toBe("q=Drohne&seite=2");
  expect(correctedSearchState(parseSearchParams("seite=2"), 24).page).toBe(2);
});

test("search numbers follow the locale", () => {
  expect(formatSearchNumber("de", 4800)).toBe("4.800");
  expect(formatSearchNumber("en", 4800)).toBe("4,800");
  expect(formatSearchNumber("de", 1.5)).toBe("1,5");
  expect(formatSearchNumber("en", 1.5)).toBe("1.5");
});
