import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { showFooterSampleMark } from "./footer-sample";
import {
  applyLiveQuery,
  catalogMode,
  categoryCounts,
  EMPTY_LIVE_QUERY,
  formatLivePrice,
  listingImagePublicUrl,
  listingSlugFromLocation,
  liveListingPath,
  mapPublicCatalog,
  orderImages,
  parseLiveQuery,
  sellerHeading,
  sellerLocation,
  textMatches,
  visibleCatalogIds,
  type LiveListing,
  type PublicSeller,
} from "./live-catalog";

const SELLER = "11111111-1111-4111-8111-111111111111";
const PRIVATE = "22222222-2222-4222-8222-222222222222";
const LISTING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const dealer: PublicSeller = {
  userId: SELLER,
  displayName: "Ada",
  accountType: "dealer",
  companyName: "Ada Robotics",
  vatId: "DE123",
  countryCode: "DE",
  city: "Bonn",
};

const person: PublicSeller = {
  userId: PRIVATE,
  displayName: "Bea",
  accountType: "private",
  companyName: null,
  vatId: null,
  countryCode: "AT",
  city: null,
};

function listing(patch: Partial<LiveListing> = {}): LiveListing {
  return {
    id: LISTING,
    title: "Nordarm R6",
    description: "Sechs Achsen",
    manufacturer: "Nordarm",
    model: "R6",
    category: "industrial",
    offerType: "used",
    condition: "good_used",
    priceAmountMinor: 2_850_000,
    priceCurrency: "EUR",
    priceOnRequest: false,
    negotiable: false,
    vatMode: "private_no_vat",
    country: "DE",
    city: "Stuttgart",
    createdAt: "2026-06-02T00:00:00.000Z",
    payload: "8 kg",
    reachRuntime: "900 mm",
    year: 2022,
    operatingHours: 100,
    defects: "keine",
    seller: dealer,
    images: [],
    ...patch,
  };
}

test("the gallery images fill their frames and the footer sample mark follows the mode", () => {
  const css = readFileSync("src/styles/mockup.css", "utf8");
  expect(css).toContain(".gal-main img,.gal-thumb img{width:100%;height:100%;object-fit:cover;display:block}");
  expect(css).toContain(".catalog-empty a.sec-link{display:inline-flex;align-items:center;box-sizing:border-box;min-height:44px;padding-block:8px}");
  expect(showFooterSampleMark(false, "/")).toBe(true);
  expect(showFooterSampleMark(false, "/beispiele")).toBe(true);
  expect(showFooterSampleMark(true, "/")).toBe(false);
  expect(showFooterSampleMark(true, "/", true)).toBe(true);
  expect(showFooterSampleMark(true, "/suche")).toBe(false);
  expect(showFooterSampleMark(true, "/impressum", true)).toBe(true);
  expect(showFooterSampleMark(true, "/beispiele")).toBe(true);
  expect(showFooterSampleMark(true, "/beispiele/d1000000-0000-4000-8000-000000000002")).toBe(true);
});

test("the empty catalog and the seller labels use the required copy", () => {
  const de = readFileSync("messages/de.json", "utf8");
  const en = readFileSync("messages/en.json", "utf8");
  expect(de).toContain("Noch keine Inserate veröffentlicht");
  expect(de).toContain("Ersten Roboter inserieren");
  expect(de).toContain("Gewerblicher Anbieter / Händler");
  expect(de).toContain("Privater Anbieter");
  expect(de).toContain("Inserat nicht gefunden");
  expect(en).toContain("No listings published yet");
  expect(en).toContain("List the first robot");
  expect(en).toContain("Commercial seller / Dealer");
  expect(en).toContain("Private seller");
  expect(en).toContain("Listing not found");
  expect(en).not.toContain("not yet available");
});

test("live mode never mixes sample ids, and sample mode ignores live ids", () => {
  expect(catalogMode(true)).toBe("live");
  expect(catalogMode(false)).toBe("sample");
  expect(visibleCatalogIds("live", [], ["sample-1"])).toEqual([]);
  expect(visibleCatalogIds("live", [LISTING], ["sample-1"])).toEqual([LISTING]);
  expect(visibleCatalogIds("sample", [LISTING], ["sample-1"])).toEqual(["sample-1"]);
});

test("slug resolution accepts a query or a rewritten path and rejects injection", () => {
  expect(listingSlugFromLocation("/de/angebot/", `?slug=${LISTING}`)).toBe(LISTING);
  expect(listingSlugFromLocation(`/de/angebot/${LISTING}/`, "")).toBe(LISTING);
  expect(listingSlugFromLocation("/de/angebot/", "?slug=kairo-h2")).toBeNull();
  expect(listingSlugFromLocation("/de/angebot/", "?slug=1%20or%20true")).toBeNull();
  expect(listingSlugFromLocation("/de/angebot/index.html", "")).toBeNull();
  expect(liveListingPath(LISTING)).toBe(`/angebot/?slug=${LISTING}`);
  expect(liveListingPath("');drop table listings;--")).toBeNull();
});

test("images use the public bucket url and a cover-first order", () => {
  const user = "11111111-1111-4111-8111-111111111111";
  const listingId = LISTING;
  const cover = `${user}/${listingId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg`;
  expect(listingImagePublicUrl("https://example.supabase.co", cover)).toBe(
    `https://example.supabase.co/storage/v1/object/public/listing-images/${cover}`,
  );
  expect(listingImagePublicUrl("http://example.supabase.co", cover)).toBeNull();
  expect(listingImagePublicUrl("https://example.supabase.co", "../secret.jpg")).toBeNull();
  expect(listingImagePublicUrl("https://example.supabase.co", "https://evil.test/a.jpg")).toBeNull();
  expect(orderImages([
    { id: "b", isCover: false, sortOrder: 0 },
    { id: "a", isCover: true, sortOrder: 2 },
    { id: "c", isCover: false, sortOrder: 1 },
  ]).map((item) => item.id)).toEqual(["a", "b", "c"]);
});

test("mapping keeps public seller fields and drops rows without a public seller", () => {
  const rows = [
    {
      id: LISTING,
      seller_id: SELLER,
      title: "Nordarm R6",
      description: "Text",
      manufacturer: "Nordarm",
      model: "R6",
      offer_type: "used",
      condition_code: "good_used",
      price_amount_minor: 2_850_000,
      price_currency: "EUR",
      price_on_request: false,
      negotiable: true,
      location_country: "de",
      location_city: "Stuttgart",
      created_at: "2026-06-02T00:00:00.000Z",
      categories: { slug: "industrial" },
      listing_images: [
        { storage_path: `${SELLER}/${LISTING}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`, is_cover: false, position: 1 },
        { storage_path: `${SELLER}/${LISTING}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg`, is_cover: true, position: 0 },
      ],
    },
    {
      id: OTHER,
      seller_id: "33333333-3333-4333-8333-333333333333",
      title: "Versteckt",
      offer_type: "used",
      condition_code: "good_used",
      price_amount_minor: 100,
      price_currency: "EUR",
      created_at: "2026-06-01T00:00:00.000Z",
      categories: { slug: "drone" },
    },
  ];
  const mapped = mapPublicCatalog(rows, [
    { user_id: SELLER, display_name: "Ada", account_type: "dealer", company_name: "Ada Robotics", vat_id: "DE123", country_code: "DE", city: "Bonn" },
    { user_id: PRIVATE, display_name: "Bea", account_type: "private", company_name: "Leak", vat_id: "DE9", country_code: "AT", city: null },
  ], "https://example.supabase.co");
  expect(mapped.map((item) => item.id)).toEqual([LISTING]);
  expect(mapped[0]?.seller.companyName).toBe("Ada Robotics");
  expect(mapped[0]?.images[0]?.isCover).toBe(true);
  expect(mapped[0]?.country).toBe("DE");
  const hidden = mapPublicCatalog([], [
    { user_id: PRIVATE, display_name: "Bea", account_type: "private", company_name: "Leak", vat_id: "DE9", country_code: "AT", city: null },
  ], "https://example.supabase.co");
  expect(hidden).toEqual([]);
  expect(mapPublicCatalog([{ id: LISTING, seller_id: PRIVATE, title: "Privat", offer_type: "used", condition_code: "like_new", price_amount_minor: 100, price_currency: "EUR", created_at: "2026-01-01T00:00:00.000Z", categories: { slug: "home" } }], [
    { user_id: PRIVATE, display_name: "Bea", account_type: "private", company_name: "Leak", vat_id: "DE9", country_code: "AT", city: null },
  ], "https://example.supabase.co")[0]?.seller).toMatchObject({ companyName: null, vatId: null, accountType: "private" });
});

test("filters and sorting stay literal and ignore postgrest operators", () => {
  const older = listing({ id: OTHER, title: "Lumo", manufacturer: "Lumo", model: "S1", city: "Wien", country: "AT", category: "service", offerType: "new", condition: "new", priceAmountMinor: 390_000, createdAt: "2026-01-01T00:00:00.000Z", seller: person });
  const priced = listing();
  const request = listing({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", title: "Anfrage", priceOnRequest: true, createdAt: "2026-07-01T00:00:00.000Z" });
  const all = [older, request, priced];
  expect(textMatches(priced, "%,(or).eq")).toBe(false);
  expect(textMatches(priced, "nordarm r6")).toBe(true);
  expect(textMatches(priced, "stuttgart")).toBe(true);
  expect(applyLiveQuery(all, { ...EMPTY_LIVE_QUERY, q: "Wien", sort: "newest" }).map((item) => item.id)).toEqual([OTHER]);
  expect(applyLiveQuery(all, { ...EMPTY_LIVE_QUERY, category: "industrial", offerType: "used", conditions: ["good_used"], country: "DE", seller: "dealer" }).map((item) => item.id)).toEqual([
    request.id,
    LISTING,
  ]);
  expect(applyLiveQuery(all, { ...EMPTY_LIVE_QUERY, priceMin: 1000, priceMax: 30000, sort: "price_asc" }).map((item) => item.id)).toEqual([OTHER, LISTING]);
  expect(applyLiveQuery(all, { ...EMPTY_LIVE_QUERY, sort: "price_desc" }).map((item) => item.id)).toEqual([LISTING, OTHER, request.id]);
  expect(categoryCounts(all)).toMatchObject({ industrial: 2, service: 1, drone: 0 });
  const parsed = parseLiveQuery(new URLSearchParams("q=Nord&kategorie=nope&zustand=new,used&angebot=new&land=de&preis_min=-5&preis_max=10&anbieter=haendler&sort=price_asc"));
  expect(parsed).toMatchObject({
    q: "Nord",
    category: null,
    offerType: "new",
    conditions: ["new"],
    country: "DE",
    priceMin: null,
    priceMax: 10,
    seller: "dealer",
    sort: "price_asc",
  });
});

test("prices and the seller box follow the public account type", () => {
  const labels = { onRequest: "Preis auf Anfrage", negotiable: "VB" };
  expect(formatLivePrice("de", listing(), labels)).toBe("28.500 EUR");
  expect(formatLivePrice("en", listing(), { onRequest: "Price on request", negotiable: "negotiable" })).toBe("EUR 28,500");
  expect(formatLivePrice("de", listing({ priceOnRequest: true, negotiable: true }), labels)).toBe("Preis auf Anfrage");
  expect(formatLivePrice("en", listing({ negotiable: true }), { onRequest: "Price on request", negotiable: "negotiable" })).toBe("EUR 28,500, negotiable");
  expect(sellerHeading(dealer)).toBe("Ada Robotics");
  expect(sellerHeading({ ...dealer, companyName: null })).toBe("Ada");
  expect(sellerHeading(person)).toBe("Bea");
  expect(sellerLocation(dealer, "Stuttgart", "DE")).toBe("Bonn, DE");
  expect(sellerLocation(person, "Wien", "AT")).toBe("Wien, AT");
});
