import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { publicSitemapPaths, sitemapCandidates } from "@/app/sitemap";
import { applyListingRedirects, listingRedirectRules, listingRedirectScript } from "@/lib/listing-redirects";
import { assignListingPaths, listingMetaDescription, listingPublicSlug, slugifyListingTitle } from "@/lib/listing-path";
import { PUBLIC_CATALOG_LIMIT, PUBLIC_LISTING_COLUMNS } from "@/lib/live-catalog";
import { indexableListings, readPublishedListings } from "@/lib/published-listings";
import { isExampleCatalog, publishedSeedListings } from "@/lib/sample-catalog";
import { showSampleNotices } from "@/lib/footer-sample";
import { isSampleListing } from "@/lib/indexing";

const LISTING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER = "aaaaaaaa-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SAMPLE = "d1000000-0000-4000-8000-000000000099";
const SELLER = "11111111-1111-4111-8111-111111111111";

const seller = {
  user_id: SELLER,
  display_name: "Ada",
  account_type: "dealer",
  company_name: "Ada Robotics",
  vat_id: "DE123",
  country_code: "DE",
  city: "Bonn",
};

function row(patch: Record<string, unknown> = {}) {
  return {
    id: LISTING,
    seller_id: SELLER,
    title: "Nordarm R6",
    description: "Sechs Achsen, öffentlich beschrieben.",
    manufacturer: "Nordarm",
    model: "R6",
    offer_type: "used",
    condition_code: "good_used",
    price_amount_minor: 2_850_000,
    price_currency: "EUR",
    price_on_request: false,
    negotiable: false,
    vat_mode: "private_no_vat",
    location_country: "DE",
    location_city: "Stuttgart",
    created_at: "2026-06-02T00:00:00.000Z",
    payload: "8 kg",
    reach_runtime: "900 mm",
    year: 2022,
    operating_hours: 100,
    defects_disclosure: "keine",
    categories: { slug: "industrial" },
    listing_images: [],
    seller_email: "geheim@example.com",
    phone: "030123",
    street: "Privatweg 1",
    ...patch,
  };
}

function jwt(payload: object) {
  return `eyJhbGciOiJub25lIn0.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.sig`;
}

test("readable slugs use the title and a short id, and collisions grow the id", () => {
  expect(slugifyListingTitle("Größe 12")).toBe("groesse-12");
  expect(listingPublicSlug("Nordarm R6", LISTING)).toBe("nordarm-r6-aaaaaaaa");
  const paths = assignListingPaths([
    { id: LISTING, title: "Nordarm R6" },
    { id: OTHER, title: "Nordarm R6" },
    { id: SAMPLE, title: "Beispiel" },
  ]);
  expect(paths.map((item) => item.slug)).toEqual(["nordarm-r6-aaaaaaaa", "nordarm-r6-aaaaaaaabbbb"]);
  expect(paths.every((item) => item.id !== SAMPLE)).toBe(true);
  expect(listingMetaDescription("kurz", "Titel")).toBe("kurz");
  expect(listingMetaDescription("a".repeat(200), "Titel").endsWith("…")).toBe(true);
  expect(listingMetaDescription("a".repeat(200), "Titel").length).toBeLessThanOrEqual(160);
});

test("indexable listings drop samples, missing sellers and private fields", () => {
  const warnings: string[] = [];
  const listings = indexableListings(
    [row(), row({ id: SAMPLE, title: "Beispielrobot" }), row({ id: OTHER, seller_id: "99999999-9999-4999-8999-999999999999", title: "Ohne Verkäufer" })],
    [seller],
    "https://example.supabase.co",
    (message) => warnings.push(message),
  );
  expect(listings.map((item) => item.id)).toEqual([LISTING]);
  expect(listings[0]?.slug).toBe("nordarm-r6-aaaaaaaa");
  expect(listings[0]?.path).toBe("/angebot/nordarm-r6-aaaaaaaa");
  expect(JSON.stringify(listings)).not.toContain("geheim@example.com");
  expect(JSON.stringify(listings)).not.toContain("Privatweg");
  expect(warnings).toEqual([]);
  for (const forbidden of ["email", "phone", "street", "role", "service_role"]) {
    expect(PUBLIC_LISTING_COLUMNS, forbidden).not.toContain(forbidden);
  }
});

test("the public read uses only the anon key and falls back when the database is missing", async () => {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    calls.push(String(input));
    const url = String(input);
    if (url.includes("/rpc/")) return new Response(JSON.stringify([seller]), { status: 200 });
    return new Response(JSON.stringify([row(), row({ id: SAMPLE, title: "Beispielrobot" })]), { status: 200 });
  };
  const warnings: string[] = [];
  const warn = (message: string) => warnings.push(message);
  const listings = await readPublishedListings({
    url: "https://example.supabase.co",
    anonKey: "sb_publishable_test",
    fetchImpl,
    warn,
  });
  expect(listings.map((item) => item.slug)).toEqual(["nordarm-r6-aaaaaaaa"]);
  expect(calls[0]).toContain("status=eq.published");
  expect(calls[0]).toContain(`limit=${PUBLIC_CATALOG_LIMIT}`);
  expect(calls.join("\n")).not.toContain("service_role");
  expect(warnings).toEqual([]);

  const missing: string[] = [];
  let fetched = false;
  await readPublishedListings({
    url: "",
    anonKey: "",
    fetchImpl: async () => {
      fetched = true;
      return new Response("[]");
    },
    warn: (message) => missing.push(message),
  });
  expect(fetched).toBe(false);
  expect(missing.join(" ")).toContain("Beispielkatalog");

  const refused: string[] = [];
  let refusedFetch = false;
  await readPublishedListings({
    url: "https://example.supabase.co",
    anonKey: jwt({ role: "service_role" }),
    fetchImpl: async () => {
      refusedFetch = true;
      return new Response("[]");
    },
    warn: (message) => refused.push(message),
  });
  expect(refusedFetch).toBe(false);
  expect(refused.join(" ")).toContain("Beispielkatalog");

  const down: string[] = [];
  const empty = await readPublishedListings({
    url: "https://example.supabase.co",
    anonKey: "sb_publishable_test",
    fetchImpl: async () => {
      throw new Error("connect ECONNREFUSED");
    },
    warn: (message) => down.push(message),
  });
  expect(empty).toEqual([]);
  expect(down.join(" ")).toContain("Beispielkatalog");
  expect(down.join(" ")).not.toContain("ECONNREFUSED");
});

test("sitemap entries and htaccess redirects use the readable path and skip samples", () => {
  const paths = publicSitemapPaths(
    sitemapCandidates([`/angebot/${listingPublicSlug("Nordarm R6", LISTING)}`, `/angebot/${publishedSeedListings()[0]?.id}`]),
  );
  expect(paths).toContain("/angebot/nordarm-r6-aaaaaaaa");
  expect(paths.some((item) => isSampleListing(item.split("/").pop() ?? ""))).toBe(false);

  const rules = listingRedirectRules([
    { id: LISTING, slug: "nordarm-r6-aaaaaaaa" },
    { id: SAMPLE, slug: "beispiel-d1000000" },
  ]);
  expect(rules.join("\n")).toContain("RewriteRule ^(de|en)/angebot/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/?$ /$1/angebot/nordarm-r6-aaaaaaaa/ [R=301,L,QSD]");
  expect(rules.join("\n")).toContain("slug=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  expect(rules.join("\n")).not.toContain(SAMPLE);

  const source = readFileSync(path.join(process.cwd(), "deploy/ionos/.htaccess"), "utf8");
  const rewritten = applyListingRedirects(source, rules);
  expect(rewritten.indexOf("nordarm-r6-aaaaaaaa")).toBeLessThan(rewritten.indexOf("RewriteRule ^(de|en)/angebot/[^/]+/?$"));
  expect(rewritten).toContain("RewriteRule ^(de|en)/angebot/[^/]+/?$ /$1/angebot/index.html [L]");

  const script = listingRedirectScript([{ id: LISTING, slug: "nordarm-r6-aaaaaaaa" }, { id: SAMPLE, slug: "beispiel" }], "");
  expect(script).toContain("nordarm-r6-aaaaaaaa");
  expect(script).toContain("location.replace");
  expect(script).not.toContain(SAMPLE);
  expect(listingRedirectScript([], "")).toBe("");
});

test("sample notices follow the listings that are actually shipped", () => {
  expect(showSampleNotices(publishedSeedListings())).toBe(true);
  expect(isExampleCatalog()).toBe(true);
  expect(showSampleNotices([{ id: LISTING }])).toBe(false);
  expect(showSampleNotices([])).toBe(false);
  const source = readFileSync(path.join(process.cwd(), "src/lib/sample-catalog.ts"), "utf8");
  const start = source.indexOf("export function isExampleCatalog");
  const body = source.slice(start, source.indexOf("export function", start + 20));
  expect(body).toContain("showSampleNotices");
  expect(body).not.toContain(".kind");
});
