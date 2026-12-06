import { readdir, readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import { CATEGORY_ORDER } from "@/lib/catalog";
import {
  SAMPLE_CATEGORIES,
  SAMPLE_CONDITIONS,
  SAMPLE_CURRENCIES,
  SAMPLE_FX_NOTICE,
  SAMPLE_FX_RATES,
  SAMPLE_FX_SOURCE,
  SAMPLE_LISTINGS,
  SAMPLE_SELLERS,
  collectSeedText,
  sampleId,
} from "./catalog";
import { renderSeedSql } from "./sql";
import { buildSnapshot, renderSnapshotModule } from "./snapshot";
import { placeholderSvg } from "./svg";
import { createMigratedDb, repoPath } from "../test-db";

const ISO_4217 = new Set([
  "AED", "AFN", "ALL", "AMD", "AOA", "ARS", "AUD", "AWG", "AZN",
  "BAM", "BBD", "BDT", "BGN", "BHD", "BIF", "BMD", "BND", "BOB", "BRL", "BSD", "BTN", "BWP", "BYN", "BZD",
  "CAD", "CDF", "CHF", "CLP", "CNY", "COP", "CRC", "CUP", "CVE", "CZK",
  "DJF", "DKK", "DOP", "DZD",
  "EGP", "ERN", "ETB", "EUR",
  "FJD", "FKP",
  "GBP", "GEL", "GHS", "GIP", "GMD", "GNF", "GTQ", "GYD",
  "HKD", "HNL", "HTG", "HUF",
  "IDR", "ILS", "INR", "IQD", "IRR", "ISK",
  "JMD", "JOD", "JPY",
  "KES", "KGS", "KHR", "KMF", "KPW", "KRW", "KWD", "KYD", "KZT",
  "LAK", "LBP", "LKR", "LRD", "LSL", "LYD",
  "MAD", "MDL", "MGA", "MKD", "MMK", "MNT", "MOP", "MRU", "MUR", "MVR", "MWK", "MXN", "MYR", "MZN",
  "NAD", "NGN", "NIO", "NOK", "NPR", "NZD",
  "OMR",
  "PAB", "PEN", "PGK", "PHP", "PKR", "PLN", "PYG",
  "QAR",
  "RON", "RSD", "RUB", "RWF",
  "SAR", "SBD", "SCR", "SDG", "SEK", "SGD", "SHP", "SLE", "SOS", "SRD", "STN", "SVC", "SYP", "SZL",
  "THB", "TJS", "TMT", "TND", "TOP", "TRY", "TTD", "TWD", "TZS",
  "UAH", "UGX", "USD", "UYU", "UZS",
  "VES", "VND", "VUV",
  "WST",
  "XAF", "XCD", "XOF", "XPF",
  "YER",
  "ZAR", "ZMW",
]);

const BRANDS = [
  "boston dynamics",
  "bostondynamics",
  "universal robots",
  "universalrobots",
  "mobile industrial robots",
  "rethink robotics",
  "willow garage",
  "fetch robotics",
  "locus robotics",
  "engineered arts",
  "hanson robotics",
  "pal robotics",
  "rainbow robotics",
  "agility robotics",
  "sanctuary ai",
  "figure ai",
  "grey orange",
  "greyorange",
  "softbank",
  "anybotics",
  "anymal",
  "unitree",
  "yaskawa",
  "fanuc",
  "kuka",
  "irobot",
  "roomba",
  "roborock",
  "ecovacs",
  "husqvarna",
  "staubli",
  "stäubli",
  "franka",
  "kinova",
  "robotiq",
  "onrobot",
  "schunk",
  "comau",
  "denso",
  "kawasaki",
  "doosan",
  "omron",
  "apptronik",
  "ubtech",
  "xiaomi",
  "cyberdog",
  "ameca",
  "asimo",
  "aibo",
  "optimus",
  "tesla",
  "toyota",
  "honda",
  "sony",
  "hyundai",
  "festo",
  "epson",
  "neato",
  "dreame",
  "narwal",
  "segway",
  "clearpath",
  "baxter",
  "motoman",
  "geekplus",
  "abb robotics",
  "bosch",
  "siemens",
  "dyson",
  "miele",
  "philips",
  "samsung",
  "panasonic",
  "mitsubishi",
  "nachi",
  "karcher",
  "kärcher",
  "vorwerk",
  "abb",
  "dji",
  "ur5",
  "ur10",
  "mir",
  "spot",
  "atlas",
  "pepper",
  "panda",
  "digit",
  "neo",
  "walker",
  "sophia",
  "hubo",
];

function hitsBrand(haystack: string, phrase: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "iu").test(haystack);
}

let db: PGlite;
let seeded: { sig: string; listings: string };

async function applySeed(database: PGlite) {
  await database.exec(await readFile(repoPath("supabase/seed.sql"), "utf8"));
}

async function fingerprint(database: PGlite) {
  const result = await database.query<{ sig: string; listings: string }>(
    `select
       (select count(*)::text from listings) as listings,
       (
         select md5(string_agg(line, E'\\n' order by line))
         from (
           select id::text || slug || name_de || name_en || updated_at::text as line from categories
           union all
           select id::text || code::text || label_de || label_en || updated_at::text from condition_levels
           union all
           select id::text || display_name || seller_type::text || country || display_currency::text || updated_at::text from profiles
           union all
           select id::text || title || description || status::text || price_amount_minor::text || price_currency::text || condition_code::text || location_country || updated_at::text from listings
           union all
           select id::text || storage_path || exif_stripped::text || coalesce(width::text, '') || updated_at::text from listing_media
           union all
           select id::text || base::text || quote::text || rate::text || as_of::text || source || updated_at::text from fx_rates
           union all
           select id::text from auth.users
         ) rows
       ) as sig`,
  );
  const row = result.rows[0];
  if (!row?.sig) throw new Error("Fingerprint failed.");
  return row;
}

beforeAll(async () => {
  db = await createMigratedDb();
  await applySeed(db);
  seeded = await fingerprint(db);
});

afterAll(async () => {
  await db.close();
});

test("published dealer seed listings pass the release check", async () => {
  const released = await db.query<{ id: string; block: string | null }>(
    `select listing.id::text as id, public.trader_release_block(listing.id, listing.seller_id) as block
     from listings as listing
     join profiles as profile on profile.id = listing.seller_id
     where listing.status = 'published' and profile.seller_type = 'haendler'`,
  );
  expect(released.rows.length).toBeGreaterThan(0);
  for (const row of released.rows) expect(row.block, row.id).toBeNull();

  const silbernaht = "d1000000-0000-4000-8000-000000000002";
  const notice = await db.query<{ trader_email: string; manufacturer_contact: string }>(
    `select profile.trader_email, safety.manufacturer_contact
     from listings as listing
     join profiles as profile on profile.id = listing.seller_id
     join listing_product_safety as safety on safety.listing_id = listing.id
     where listing.id = $1`,
    [silbernaht],
  );
  expect(notice.rows[0]).toEqual({
    trader_email: "support@emporobot.com",
    manufacturer_contact: "Nähwerk Kundendienst, Nebelstadt",
  });
  const blanks = await db.query(
    `select 'profile' as src from profiles
     where trader_email = '' or legal_form = '' or street = '' or postal_code = '' or phone = ''
        or register_name = '' or register_number = ''
     union all
     select 'safety' from listing_product_safety
     where manufacturer_name = '' or manufacturer_address = '' or manufacturer_contact = ''
        or product_identifier = '' or safety_warnings = ''
        or eu_responsible_name = '' or eu_responsible_address = '' or eu_responsible_contact = ''
        or weee_registration = '' or lucid_number = ''`,
  );
  expect(blanks.rows).toEqual([]);
  expect(await readFile(repoPath("supabase/seed.sql"), "utf8")).not.toContain("@silbernaht.example");
});

test("the catalog covers categories, conditions, currencies and a fixed example fx date", () => {
  expect(SAMPLE_CATEGORIES.map((row) => row.slug)).toEqual([...CATEGORY_ORDER]);
  expect(SAMPLE_CONDITIONS.map((row) => row.code)).toEqual([
    "new",
    "like_new",
    "good_used",
    "used_visible_wear",
    "for_parts",
  ]);
  expect(SAMPLE_LISTINGS.length).toBeGreaterThanOrEqual(20);
  expect(SAMPLE_LISTINGS.length).toBeLessThanOrEqual(30);
  expect(SAMPLE_LISTINGS.filter((row) => row.status === "published")).toHaveLength(24);
  expect(SAMPLE_LISTINGS.some((row) => row.status === "paused")).toBe(true);
  expect(SAMPLE_LISTINGS.some((row) => row.status === "hidden")).toBe(true);
  expect(SAMPLE_SELLERS.length).toBeGreaterThanOrEqual(8);
  expect(new Set(SAMPLE_LISTINGS.map((row) => row.currency)).size).toBeGreaterThanOrEqual(8);
  expect(SAMPLE_FX_RATES.every((row) => row.source === SAMPLE_FX_SOURCE && row.asOf === "2026-01-15")).toBe(true);
  expect(SAMPLE_FX_SOURCE).toBe("example");
  expect(de.sample.banner).toBe("Beispieldaten");
  expect(en.sample.banner).toBe("Sample data");
  expect(de.sample.detail).toContain(SAMPLE_FX_NOTICE.de);
  expect(en.sample.detail).toContain(SAMPLE_FX_NOTICE.en);
});

test("every demo listing has a condition, an ISO currency and a fictional seller", () => {
  const titles = new Set<string>();
  for (const listing of SAMPLE_LISTINGS) {
    expect(SAMPLE_CONDITIONS.some((row) => row.code === listing.condition)).toBe(true);
    expect(listing.currency).toMatch(/^[A-Z]{3}$/);
    expect(ISO_4217.has(listing.currency), listing.currency).toBe(true);
    expect(listing.currency in SAMPLE_CURRENCIES).toBe(true);
    const seller = SAMPLE_SELLERS.find((row) => row.n === listing.seller);
    expect(seller, listing.title).toBeDefined();
    expect(listing.country).toBe(seller?.country);
    expect(listing.currency).toBe(seller?.displayCurrency);
    expect(seller?.email.endsWith("@example.invalid")).toBe(true);
    expect(titles.has(listing.title)).toBe(false);
    titles.add(listing.title);
  }
});

test("seed text does not contain real robot brands", () => {
  expect(hitsBrand("A used KUKA arm", "kuka")).toBe(true);
  expect(hitsBrand("Werkstatt Klammergut", "kuka")).toBe(false);
  expect(hitsBrand("Atelier Lumenkamm", "abb")).toBe(false);
  const haystack = collectSeedText();
  const found = BRANDS.filter((phrase) => hitsBrand(haystack, phrase));
  expect(found).toEqual([]);
});

test("generated sql, snapshot and svg files match the catalog", async () => {
  expect(await readFile(repoPath("supabase/seed.sql"), "utf8")).toBe(renderSeedSql());
  expect(await readFile(repoPath("src/data/sample-catalog.ts"), "utf8")).toBe(renderSnapshotModule());
  const snapshot = buildSnapshot();
  expect(snapshot.kind).toBe("example");
  expect(snapshot.fx.source).toBe("example");
  expect(snapshot.listings).toHaveLength(24);
  expect(snapshot.listings.every((row) => row.status === "published")).toBe(true);
  const withheld = new Set<string>(
    SAMPLE_LISTINGS.filter((row) => row.status !== "published").map((row) => row.title),
  );
  expect(snapshot.listings.some((row) => withheld.has(row.title))).toBe(false);

  const expected = SAMPLE_LISTINGS.map((row) => `${sampleId("d", row.n)}.svg`).sort();
  const names = (await readdir(repoPath("public/sample"))).filter((name) => name.endsWith(".svg")).sort();
  expect(names).toEqual(expected);
  for (const listing of SAMPLE_LISTINGS) {
    const svg = await readFile(repoPath("public/sample", `${sampleId("d", listing.n)}.svg`), "utf8");
    expect(svg).toBe(placeholderSvg(listing.title, listing.n));
    expect(svg.toLowerCase()).not.toContain("exif");
    expect(svg).not.toContain("GPS");
  }
});

test("running the seed twice does not change the row count or the rows", async () => {
  expect(Number(seeded.listings)).toBe(SAMPLE_LISTINGS.length);
  await applySeed(db);
  const again = await fingerprint(db);
  expect(again).toEqual(seeded);

  const counts = await db.query<{
    categories: string;
    conditions: string;
    profiles: string;
    listings: string;
    media: string;
    fx: string;
    users: string;
  }>(
    `select
       (select count(*)::text from categories) as categories,
       (select count(*)::text from condition_levels) as conditions,
       (select count(*)::text from profiles) as profiles,
       (select count(*)::text from listings) as listings,
       (select count(*)::text from listing_media) as media,
       (select count(*)::text from fx_rates) as fx,
       (select count(*)::text from auth.users) as users`,
  );
  expect(counts.rows[0]).toEqual({
    categories: String(SAMPLE_CATEGORIES.length),
    conditions: String(SAMPLE_CONDITIONS.length),
    profiles: String(SAMPLE_SELLERS.length),
    listings: String(SAMPLE_LISTINGS.length),
    media: String(SAMPLE_LISTINGS.length),
    fx: String(SAMPLE_FX_RATES.length),
    users: String(SAMPLE_SELLERS.length),
  });
});

test("anon still sees only published demo listings", async () => {
  const guarded = await db.query<{ relrowsecurity: boolean }>(
    `select c.relrowsecurity
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'listings'`,
  );
  expect(guarded.rows[0]?.relrowsecurity).toBe(true);

  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    await db.exec("set local role anon");
    const listings = await db.query<{ title: string; condition_code: string; price_currency: string }>(
      "select title, condition_code::text as condition_code, price_currency from listings order by title",
    );
    expect(listings.rows).toHaveLength(24);
    const titles = listings.rows.map((row) => row.title);
    for (const listing of SAMPLE_LISTINGS) {
      if (listing.status === "published") expect(titles).toContain(listing.title);
      else expect(titles).not.toContain(listing.title);
    }
    for (const row of listings.rows) {
      expect(row.condition_code.length).toBeGreaterThan(0);
      expect(row.price_currency.trim()).toMatch(/^[A-Z]{3}$/);
      expect(ISO_4217.has(row.price_currency.trim())).toBe(true);
    }
    const media = await db.query("select id from listing_media");
    expect(media.rows).toHaveLength(24);
  } finally {
    await db.exec("rollback");
  }
});

test("the seed does not rewrite categories and uses the fixed category ids", () => {
  const sql = renderSeedSql();
  expect(sql).not.toMatch(/insert\s+into\s+public\.categories/i);
  expect(sql).not.toMatch(/update\s+public\.categories/i);
  expect(sql).not.toMatch(/categories\.id\s*=\s*excluded\.id/i);
  for (const category of SAMPLE_CATEGORIES) {
    expect(sql).toContain(`${category.id}`);
  }
});

test("seeding when listings already exist does not raise a foreign key error and is idempotent", async () => {
  const fresh = await createMigratedDb();
  try {
    const categories = await fresh.query<{ id: string; slug: string }>(
      "select id::text as id, slug from categories order by slug",
    );
    expect(categories.rows).toEqual(
      [...SAMPLE_CATEGORIES]
        .map((row) => ({ id: row.id, slug: row.slug }))
        .sort((a, b) => a.slug.localeCompare(b.slug)),
    );

    const seller = SAMPLE_SELLERS[0];
    const industrial = SAMPLE_CATEGORIES.find((row) => row.slug === "industrial");
    if (!seller || !industrial) throw new Error("Sample catalog is missing the seller or industrial category.");
    const listingId = "d2000000-0000-4000-8000-000000000001";
    await fresh.query("insert into auth.users (id) values ($1)", [seller.id]);
    await fresh.query(
      `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
       values ($1, $2, $3, $4, $5, $6, 'user')
       on conflict (id) do update set
         display_name = excluded.display_name,
         seller_type = excluded.seller_type,
         country = excluded.country,
         locale = excluded.locale,
         display_currency = excluded.display_currency,
         role = excluded.role`,
      [seller.id, seller.displayName, seller.sellerType, seller.country, seller.locale, seller.displayCurrency],
    );
    await fresh.query(
      `insert into listings (
        id, seller_id, category_id, condition_code, title, description, offer_type,
        price_amount_minor, price_currency, location_country, location_city,
        shipping_options, status, fee_bps, payment_mode
      ) values (
        $1, $2, $3, 'good_used', 'Bestehendes Inserat', 'Schon da.', 'used',
        1000, 'EUR', 'DE', 'Bonn', '[]'::jsonb, 'published', 0, 'off_platform'
      )`,
      [listingId, seller.id, industrial.id],
    );

    await applySeed(fresh);
    const kept = await fresh.query<{ category_id: string; title: string }>(
      "select category_id::text as category_id, title from listings where id = $1",
      [listingId],
    );
    expect(kept.rows[0]).toEqual({ category_id: industrial.id, title: "Bestehendes Inserat" });
    const ids = await fresh.query<{ id: string; slug: string }>(
      "select id::text as id, slug from categories order by slug",
    );
    expect(ids.rows).toEqual(categories.rows);

    const first = await fingerprint(fresh);
    await applySeed(fresh);
    const second = await fingerprint(fresh);
    expect(second).toEqual(first);
    const still = await fresh.query<{ category_id: string }>(
      "select category_id::text as category_id from listings where id = $1",
      [listingId],
    );
    expect(still.rows[0]?.category_id).toBe(industrial.id);
  } finally {
    await fresh.close();
  }
});

test("the category id migration keeps listing foreign keys and can run twice", async () => {
  const fresh = await createMigratedDb();
  try {
    const seller = SAMPLE_SELLERS[0];
    const industrial = SAMPLE_CATEGORIES.find((row) => row.slug === "industrial");
    if (!seller || !industrial) throw new Error("Sample catalog is missing the seller or industrial category.");
    const listingId = "d2000000-0000-4000-8000-000000000002";
    const drifted = "99999999-9999-4999-8999-999999999999";
    await fresh.query("insert into auth.users (id) values ($1)", [seller.id]);
    await fresh.query(
      `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
       values ($1, $2, $3, $4, $5, $6, 'user')
       on conflict (id) do update set
         display_name = excluded.display_name,
         seller_type = excluded.seller_type,
         country = excluded.country,
         locale = excluded.locale,
         display_currency = excluded.display_currency,
         role = excluded.role`,
      [seller.id, seller.displayName, seller.sellerType, seller.country, seller.locale, seller.displayCurrency],
    );
    await fresh.query(
      `insert into listings (
        id, seller_id, category_id, condition_code, title, description, offer_type,
        price_amount_minor, price_currency, location_country, location_city,
        shipping_options, status, fee_bps, payment_mode
      ) values (
        $1, $2, $3, 'good_used', 'Altes Inserat', 'Hängt an der Kategorie.', 'used',
        1000, 'EUR', 'DE', 'Bonn', '[]'::jsonb, 'sold', 0, 'off_platform'
      )`,
      [listingId, seller.id, industrial.id],
    );

    await fresh.exec(`
      alter table public.listings drop constraint listings_category_id_categories_id_fk;
      alter table public.listings
        add constraint listings_category_id_categories_id_fk
        foreign key (category_id) references public.categories (id)
        on delete restrict on update cascade;
      alter table public.categories drop constraint categories_parent_id_fkey;
      alter table public.categories
        add constraint categories_parent_id_fkey
        foreign key (parent_id) references public.categories (id)
        on delete set null on update cascade;
      update public.categories set id = '${drifted}' where slug = 'industrial';
      alter table public.listings drop constraint listings_category_id_categories_id_fk;
      alter table public.listings
        add constraint listings_category_id_categories_id_fk
        foreign key (category_id) references public.categories (id)
        on delete restrict;
      alter table public.categories drop constraint categories_parent_id_fkey;
      alter table public.categories
        add constraint categories_parent_id_fkey
        foreign key (parent_id) references public.categories (id)
        on delete set null;
    `);
    const driftedRow = await fresh.query<{ category_id: string }>(
      "select category_id::text as category_id from listings where id = $1",
      [listingId],
    );
    expect(driftedRow.rows[0]?.category_id).toBe(drifted);

    await fresh.exec(await readFile(repoPath("supabase/migrations/20261129215730_fixed_category_ids.sql"), "utf8"));
    await fresh.exec(await readFile(repoPath("supabase/migrations/20261129215730_fixed_category_ids.sql"), "utf8"));

    const restored = await fresh.query<{ id: string; category_id: string }>(
      `select categories.id::text as id, listings.category_id::text as category_id
       from listings
       join categories on categories.id = listings.category_id
       where listings.id = $1 and categories.slug = 'industrial'`,
      [listingId],
    );
    expect(restored.rows[0]).toEqual({ id: industrial.id, category_id: industrial.id });

    const actions = await fresh.query<{ name: string; def: string }>(
      `select conname as name, pg_get_constraintdef(oid) as def
       from pg_constraint
       where conname in ('listings_category_id_categories_id_fk', 'categories_parent_id_fkey')
       order by conname`,
    );
    expect(actions.rows.map((row) => row.def).join("\n")).not.toMatch(/ON UPDATE CASCADE/i);
  } finally {
    await fresh.close();
  }
});

test("stored demo rows keep the fixed ids, condition and example fx source", async () => {
  const industrial = await db.query<{ id: string }>("select id::text as id from categories where slug = 'industrial'");
  expect(industrial.rows[0]?.id).toBe(sampleId("a", 2));

  const rows = await db.query<{ condition_code: string; price_currency: string; status: string }>(
    "select condition_code::text as condition_code, price_currency, status::text as status from listings",
  );
  expect(rows.rows).toHaveLength(SAMPLE_LISTINGS.length);
  for (const row of rows.rows) {
    expect(SAMPLE_CONDITIONS.some((level) => level.code === row.condition_code)).toBe(true);
    expect(row.price_currency.trim()).toMatch(/^[A-Z]{3}$/);
    expect(ISO_4217.has(row.price_currency.trim())).toBe(true);
  }

  const fx = await db.query<{ source: string; as_of: string }>(
    "select source, as_of::text as as_of from fx_rates",
  );
  expect(fx.rows.length).toBe(SAMPLE_FX_RATES.length);
  expect(fx.rows.every((row) => row.source === "example" && row.as_of === "2026-01-15")).toBe(true);
});
