import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { publicSitemapPaths, sitemapCandidates } from "@/app/sitemap";
import { showSampleNotices } from "@/lib/footer-sample";
import { isSampleListing } from "@/lib/indexing";
import { applyListingRedirects, listingRedirectRules, listingRedirectScript } from "@/lib/listing-redirects";
import { assignListingPaths, listingMetaDescription, listingPublicSlug, slugifyListingTitle } from "@/lib/listing-path";
import { catalogMode, PUBLIC_LISTING_COLUMNS } from "@/lib/live-catalog";
import { indexableListings, loadPublishedListings, readPublishedListings } from "@/lib/published-listings";
import { isExampleCatalog, publishedSeedListings } from "@/lib/sample-catalog";
import { isAllowedPublicKey } from "@/lib/supabase-public-key";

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

test("the public read allows only an anon jwt or a publishable key and aborts otherwise", async () => {
  const calls: { url: string; cache: string }[] = [];
  let generation = 1;
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), cache: String(init?.cache ?? "") });
    const url = String(input);
    if (url.includes("/rpc/")) return new Response(JSON.stringify([seller]), { status: 200 });
    const rows = generation === 1 ? [row(), row({ id: OTHER, title: "Zweiter Arm" })] : [row({ id: OTHER, title: "Zweiter Arm" })];
    return new Response(JSON.stringify(rows), { status: 200 });
  };
  const first = await readPublishedListings({
    url: "https://example.supabase.co",
    anonKey: "sb_publishable_test",
    fetchImpl,
  });
  expect(first.map((item) => item.id)).toEqual([LISTING, OTHER]);
  expect(calls.every((call) => call.cache === "no-store")).toBe(true);
  expect(calls[0]?.url).toContain("status=eq.published");
  generation = 2;
  const second = await readPublishedListings({
    url: "https://example.supabase.co",
    anonKey: jwt({ role: "anon" }),
    fetchImpl,
  });
  expect(second.map((item) => item.id)).toEqual([OTHER]);
  const sitemap = publicSitemapPaths(sitemapCandidates(second.map((item) => item.path)));
  expect(sitemap.some((item) => item.includes("nordarm-r6-aaaaaaaa"))).toBe(false);
  expect(sitemap).toContain("/angebot/zweiter-arm-aaaaaaaa");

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

  const secretKey = `${["sb", "secret"].join("_")}_not_real`;
  for (const key of [jwt({ role: "service_role" }), jwt({ role: "supabase_admin" }), secretKey, `  ${secretKey}`, "irgendein-string", jwt({})]) {
    let called = false;
    await expect(
      readPublishedListings({
        url: "https://example.supabase.co",
        anonKey: key,
        fetchImpl: async () => {
          called = true;
          return new Response("[]");
        },
      }),
    ).rejects.toThrow(/abgebrochen/);
    expect(called, key).toBe(false);
    expect(isAllowedPublicKey(key), key).toBe(false);
  }
  expect(isAllowedPublicKey("sb_publishable_test")).toBe(true);
  expect(isAllowedPublicKey(jwt({ role: "anon" }))).toBe(true);

  await expect(
    readPublishedListings({
      url: "https://example.supabase.co",
      anonKey: "sb_publishable_test",
      fetchImpl: async () => {
        throw new Error("connect ECONNREFUSED");
      },
    }),
  ).rejects.toThrow(/abgebrochen/);
  await expect(
    readPublishedListings({
      url: "https://example.supabase.co",
      anonKey: "sb_publishable_test",
      fetchImpl: async () => new Response("nope", { status: 500 }),
    }),
  ).rejects.toThrow(/abgebrochen/);
});

test("the ionos build stops before next when the key is not on the allowlist", () => {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/build-ionos.ts"], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: `${["sb", "secret"].join("_")}_not_a_real_key`,
      CHECK_LEGAL_PLACEHOLDERS: "0",
      REQUIRE_LEGAL_EXPORT: "0",
    },
  });
  expect(result.status).not.toBe(0);
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  expect(output).toContain("abgebrochen");
  expect(output).not.toContain("not_a_real_key");
  expect(output).not.toContain("Compiled successfully");
});

test("the pages export never reads the database", async () => {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  const base = process.env.NEXT_PUBLIC_BASE_PATH;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  process.env.NEXT_PUBLIC_SITE_URL = "https://hidrofiber.github.io/emporobot";
  process.env.NEXT_PUBLIC_BASE_PATH = "/emporobot";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test";
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    throw new Error("pages must not fetch");
  }) as typeof fetch;
  try {
    await expect(loadPublishedListings()).resolves.toEqual([]);
    expect(calls).toBe(0);
  } finally {
    globalThis.fetch = original;
    if (site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = site;
    if (base === undefined) delete process.env.NEXT_PUBLIC_BASE_PATH;
    else process.env.NEXT_PUBLIC_BASE_PATH = base;
    if (url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    if (key === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = key;
  }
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

test("sample notices follow the catalog mode, including the mixed catalog", () => {
  expect(publishedSeedListings().some((item) => isSampleListing(item.id))).toBe(true);
  expect(showSampleNotices("sample")).toBe(true);
  expect(showSampleNotices(catalogMode(false))).toBe(true);
  expect(showSampleNotices("live")).toBe(false);
  expect(showSampleNotices(catalogMode(true))).toBe(false);
  expect(isExampleCatalog()).toBe(true);
  const layout = readFileSync(path.join(process.cwd(), "src/app/(site)/[locale]/(public)/layout.tsx"), "utf8");
  const footer = readFileSync(path.join(process.cwd(), "src/components/footer-rights.tsx"), "utf8");
  expect(layout).toContain("showSampleNotices()");
  expect(layout).not.toContain("publishedSeedListings");
  expect(footer).toContain("showSampleNotices()");
  expect(footer).not.toContain("publishedSeedListings");
});
