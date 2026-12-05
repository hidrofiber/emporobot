import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { createMigratedDb } from "./test-db";

const SELLER = "11111111-1111-4111-8111-111111111111";
const BUYER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const ADMIN = "44444444-4444-4444-8444-444444444444";

let db: PGlite;
let categoryId: string;

beforeAll(async () => {
  db = await createMigratedDb();
  const category = await db.query<{ id: string }>(
    "select id from categories where slug = 'industrial'",
  );
  categoryId = category.rows[0]?.id ?? "";
  if (!categoryId) throw new Error("Seed did not insert the industrial category.");
});

afterAll(async () => {
  await db.close();
});

async function scenario(run: () => Promise<void>) {
  await db.exec("begin");
  try {
    await run();
  } finally {
    await db.exec("rollback");
  }
}

async function expectRejected(run: () => Promise<unknown>) {
  await db.exec("savepoint attempt");
  await expect(run()).rejects.toThrow();
  await db.exec("rollback to savepoint attempt");
}

async function asRole(role: "anon" | "authenticated", userId?: string, aal?: "aal1" | "aal2") {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
  const claims: Record<string, string> = {};
  if (userId) claims.sub = userId;
  if (aal) claims.aal = aal;
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    Object.keys(claims).length > 0 ? JSON.stringify(claims) : "",
  ]);
  await db.exec(`set local role ${role}`);
}

async function insertUser(
  id: string,
  name: string,
  role: "user" | "admin" = "user",
  sellerType: "privat" | "haendler" = "privat",
) {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, $3, 'DE', 'de', 'EUR', $4)
     on conflict (id) do update set
       display_name = excluded.display_name,
       seller_type = excluded.seller_type,
       country = excluded.country,
       locale = excluded.locale,
       display_currency = excluded.display_currency,
       role = excluded.role`,
    [id, name, sellerType, role],
  );
}

async function insertListing(input: {
  sellerId?: string;
  title?: string;
  status?: string;
  conditionCode?: string;
  priceCurrency?: string;
  feeBps?: number;
  paymentMode?: string;
} = {}) {
  return db.query<{ id: string }>(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city,
      shipping_options, status, fee_bps, payment_mode
    ) values (
      $1, $2, $3, $4, 'Sechs Achsen, betriebsbereit.', 'used',
      250000, $5, 'DE', 'Bonn', '[]'::jsonb, $6, $7, $8
    ) returning id`,
    [
      input.sellerId ?? SELLER,
      categoryId,
      input.conditionCode ?? "good_used",
      input.title ?? "Cobot",
      input.priceCurrency ?? "EUR",
      input.status ?? "published",
      input.feeBps ?? 0,
      input.paymentMode ?? "off_platform",
    ],
  );
}

async function readyDealer(sellerId: string, listingId: string) {
  await db.query(
    `update profiles set
       company_name = 'Ada Handel', legal_form = 'GmbH', street = 'Hafenweg 4',
       postal_code = '53111', city = 'Bonn', trader_email = 'ada@example.com',
       offers_lawful_goods = true
     where id = $1`,
    [sellerId],
  );
  await db.query(
    `insert into listing_product_safety (
       listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
       manufacturer_in_eu, product_identifier, safety_warnings
     ) values ($1, 'Werk', 'Hafenweg 4, Bonn', 'safety@example.com', true, 'HX-1', 'Betriebsanleitung beachten.')
     on conflict (listing_id) do nothing`,
    [listingId],
  );
}

test("row level security is enabled and the policy set is complete", async () => {
  const tables = await db.query<{ relname: string; relrowsecurity: boolean }>(
    `select c.relname, c.relrowsecurity
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
     order by c.relname`,
  );
  expect(tables.rows.map((row) => row.relname)).toEqual([
    "account_states",
    "admin_audit_log",
    "admin_pending_actions",
    "analytics_daily",
    "analytics_event_daily",
    "analytics_event_path_daily",
    "analytics_events",
    "analytics_funnel_daily",
    "analytics_salt",
    "analytics_search_daily",
    "app_roles",
    "categories",
    "condition_levels",
    "content_reports",
    "error_log",
    "fx_rates",
    "listing_images",
    "listing_media",
    "listing_product_safety",
    "listing_reviews",
    "listings",
    "moderation_notices",
    "profiles",
    "purchase_requests",
    "report_rate_pepper",
    "user_roles",
    "waitlist",
  ]);
  expect(tables.rows.every((row) => row.relrowsecurity)).toBe(true);

  const policies = await db.query<{ policyname: string }>(
    "select policyname from pg_policies where schemaname = 'public' order by policyname",
  );
  expect(policies.rows.map((row) => row.policyname)).toEqual([
    "account_states_select",
    "admin_audit_log_select",
    "admin_pending_actions_select",
    "analytics_daily_select",
    "analytics_event_daily_select",
    "analytics_event_path_daily_select",
    "analytics_funnel_daily_select",
    "analytics_search_daily_select",
    "app_roles_select",
    "categories_select_public",
    "condition_levels_select_public",
    "content_reports_select",
    "error_log_select",
    "fx_rates_select_public",
    "listing_images_delete",
    "listing_images_insert",
    "listing_images_select",
    "listing_images_update",
    "listing_media_delete",
    "listing_media_insert",
    "listing_media_select",
    "listing_media_update",
    "listing_product_safety_delete",
    "listing_product_safety_insert",
    "listing_product_safety_select",
    "listing_product_safety_update",
    "listing_reviews_select",
    "listings_delete",
    "listings_insert",
    "listings_select",
    "listings_update",
    "moderation_notices_select",
    "profiles_insert_own",
    "profiles_select_own",
    "profiles_update_own",
    "purchase_requests_admin_all",
    "purchase_requests_insert",
    "purchase_requests_select",
    "purchase_requests_update_seller",
    "user_roles_select",
    "waitlist_select",
  ]);
});

test("seed loads the five categories and condition levels", async () => {
  const categories = await db.query<{ slug: string; name_de: string; name_en: string }>(
    "select slug, name_de, name_en from categories",
  );
  expect(categories.rows.map((row) => row.slug).sort()).toEqual([...CATEGORY_ORDER].sort());
  expect(categories.rows).toEqual(
    expect.arrayContaining([
      { slug: "humanoid", name_de: "Humanoide", name_en: "Humanoids" },
      { slug: "industrial", name_de: "Industrie", name_en: "Industrial" },
      { slug: "home", name_de: "Haushalt", name_en: "Household" },
    ]),
  );

  const levels = await db.query<{
    code: string;
    label_de: string;
    label_en: string;
    criteria_de: string;
    criteria_en: string;
  }>("select code, label_de, label_en, criteria_de, criteria_en from condition_levels order by sort_order");

  expect(levels.rows.map((row) => row.code)).toEqual([
    "new",
    "like_new",
    "good_used",
    "used_visible_wear",
    "for_parts",
  ]);
  expect(levels.rows.map((row) => row.label_de)).toEqual([
    "Neu",
    "Wie neu",
    "Gut gebraucht",
    "Gebraucht mit Gebrauchsspuren",
    "Für Teile / defekt",
  ]);
  expect(levels.rows.map((row) => row.label_en)).toEqual([
    "New",
    "Like new",
    "Good used",
    "Used with visible wear",
    "For parts / defective",
  ]);
  for (const row of levels.rows) {
    expect(row.criteria_de.length).toBeGreaterThan(20);
    expect(row.criteria_en.length).toBeGreaterThan(20);
  }
});

test("currency, fee, payment mode and condition are constrained", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");

    const created = await insertListing();
    expect(created.rows).toHaveLength(1);
    const stored = await db.query<{ fee_bps: number; payment_mode: string; price_currency: string }>(
      "select fee_bps, payment_mode, price_currency from listings where id = $1",
      [created.rows[0].id],
    );
    expect(stored.rows[0]).toMatchObject({
      fee_bps: 0,
      payment_mode: "off_platform",
      price_currency: "EUR",
    });

    await expectRejected(() => insertListing({ priceCurrency: "EU" }));
    await expectRejected(() => insertListing({ priceCurrency: "EURO" }));
    await expectRejected(() => insertListing({ priceCurrency: "eur" }));
    await expectRejected(() => insertListing({ feeBps: 1 }));
    await expectRejected(() => insertListing({ paymentMode: "card" }));
    await expectRejected(() => insertListing({ conditionCode: "mint" }));

    await expectRejected(() =>
      db.query(
        `insert into fx_rates (base, quote, rate, as_of, source)
         values ('EU', 'USD', 1.1, '2026-11-01', 'ECB')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into fx_rates (base, quote, rate, as_of, source)
         values ('EUR', 'USD', 1.1, '2026-11-01', 'other')`,
      ),
    );
  });
});

test("anon reads only published listings and reference data", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    const published = await insertListing({ title: "Sichtbar", status: "published" });
    const draft = await insertListing({ title: "Entwurf", status: "draft" });
    await db.query(
      `insert into listing_media (listing_id, storage_path, width, height, exif_stripped, sort)
       values ($1, 'listings/public/1.jpg', 1200, 800, true, 0)`,
      [published.rows[0].id],
    );
    await db.query(
      `insert into listing_media (listing_id, storage_path, width, height, exif_stripped, sort)
       values ($1, 'listings/draft/1.jpg', 800, 600, false, 0)`,
      [draft.rows[0].id],
    );

    await asRole("anon");

    const listings = await db.query<{ title: string }>("select title from listings order by title");
    expect(listings.rows.map((row) => row.title)).toEqual(["Sichtbar"]);

    const media = await db.query<{ storage_path: string }>("select storage_path from listing_media");
    expect(media.rows.map((row) => row.storage_path)).toEqual(["listings/public/1.jpg"]);

    const categories = await db.query("select id from categories");
    expect(categories.rows).toHaveLength(5);
    const levels = await db.query("select code from condition_levels");
    expect(levels.rows).toHaveLength(5);

    const uid = await db.query<{ uid: string | null }>("select auth.uid() as uid");
    expect(uid.rows[0].uid).toBeNull();
  });
});

test("a stranger cannot change a listing, the owner can", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(OTHER, "Cem");
    const listing = await insertListing({ title: "Cobot", status: "draft" });
    const id = listing.rows[0].id;

    await asRole("authenticated", OTHER);
    const blocked = await db.query("update listings set title = 'Fremd' where id = $1", [id]);
    expect(blocked.rowCount).toBe(0);

    await asRole("authenticated", SELLER);
    const uid = await db.query<{ uid: string }>("select auth.uid() as uid");
    expect(uid.rows[0].uid).toBe(SELLER);
    const updated = await db.query("update listings set title = 'Cobot überarbeitet' where id = $1", [id]);
    expect(updated.rowCount).toBe(1);

    await db.exec("reset role");
    const stored = await db.query<{ title: string }>("select title from listings where id = $1", [id]);
    expect(stored.rows[0].title).toBe("Cobot überarbeitet");
  });
});

test("an admin can read and update a foreign draft", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(ADMIN, "Admin", "admin");
    const listing = await insertListing({ title: "Entwurf", status: "draft" });

    await asRole("authenticated", ADMIN, "aal1");
    const hiddenFromAal1 = await db.query<{ title: string }>("select title from listings where id = $1", [
      listing.rows[0].id,
    ]);
    expect(hiddenFromAal1.rows).toEqual([]);
    const blocked = await db.query("update listings set status = 'hidden' where id = $1", [
      listing.rows[0].id,
    ]);
    expect(blocked.rowCount).toBe(0);

    await asRole("authenticated", ADMIN, "aal2");
    const visible = await db.query<{ title: string }>("select title from listings where id = $1", [
      listing.rows[0].id,
    ]);
    expect(visible.rows.map((row) => row.title)).toEqual(["Entwurf"]);
    const updated = await db.query("update listings set status = 'hidden' where id = $1", [
      listing.rows[0].id,
    ]);
    expect(updated.rowCount).toBe(1);
  });
});

test("a purchase request is visible only to the buyer and the seller", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(BUYER, "Bea");
    await insertUser(OTHER, "Cem");
    const listing = await insertListing({ title: "Sichtbar", status: "published" });
    const listingId = listing.rows[0].id;

    await asRole("anon");
    await expectRejected(() =>
      db.query(
        `insert into purchase_requests (listing_id, buyer_name, buyer_email, delivery_country)
         values ($1, 'Bea', 'bea@example.com', 'FR')`,
        [listingId],
      ),
    );

    await asRole("authenticated", BUYER);
    await db.query(
      `insert into purchase_requests (
        listing_id, buyer_id, buyer_name, buyer_email, delivery_country, message
      ) values ($1, $2, 'Bea', 'bea@example.com', 'FR', 'Ist der Roboter noch da?')`,
      [listingId, BUYER],
    );

    const asBuyer = await db.query("select id from purchase_requests");
    expect(asBuyer.rows).toHaveLength(1);

    await asRole("authenticated", SELLER);
    const asSeller = await db.query<{ buyer_email: string }>(
      "select buyer_email from purchase_requests",
    );
    expect(asSeller.rows.map((row) => row.buyer_email)).toEqual(["bea@example.com"]);

    await asRole("authenticated", OTHER);
    const asOther = await db.query("select id from purchase_requests");
    expect(asOther.rows).toEqual([]);

    await asRole("anon");
    await expectRejected(() => db.query("select id from purchase_requests"));
  });
});

test("public profile fields are on the view, role stays private", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(OTHER, "Cem");
    await insertListing({ title: "Sichtbar", status: "published" });

    await asRole("anon");
    const pub = await db.query<{ display_name: string }>(
      "select * from profiles_public order by display_name",
    );
    expect(pub.rows.map((row) => row.display_name)).toEqual(["Ada"]);
    expect(pub.fields.map((field) => field.name)).not.toContain("role");
    await expectRejected(() => db.query("select role from profiles"));

    await asRole("authenticated", OTHER);
    const own = await db.query<{ display_name: string }>("select display_name from profiles");
    expect(own.rows.map((row) => row.display_name)).toEqual(["Cem"]);
    const renamed = await db.query("update profiles set display_name = 'Cem K.' where id = $1", [OTHER]);
    expect(renamed.rowCount).toBe(1);
    await expectRejected(() => db.query("update profiles set role = 'admin' where id = $1", [OTHER]));
  });
});

test("migrations run as a non-superuser who cannot create in auth", async () => {
  const owner = await db.query<{ owner: string }>(
    `select pg_get_userbyid(c.relowner) as owner
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'listings'`,
  );
  expect(owner.rows[0].owner).toBe("emporobot_migrator");

  const role = await db.query<{ rolsuper: boolean; can_create: boolean }>(
    `select
       rolsuper,
       has_schema_privilege('emporobot_migrator', 'auth', 'CREATE') as can_create
     from pg_roles
     where rolname = 'emporobot_migrator'`,
  );
  expect(role.rows[0]).toEqual({ rolsuper: false, can_create: false });

  const authTables = await db.query<{ tablename: string }>(
    "select tablename from pg_tables where schemaname = 'auth' order by tablename",
  );
  expect(authTables.rows.map((row) => row.tablename)).toEqual(["users"]);

  await db.exec("set role emporobot_migrator");
  try {
    await expect(db.exec("create table auth.should_fail (id int)")).rejects.toThrow(/permission denied/i);
  } finally {
    await db.exec("reset role");
  }
});

test("anon and authenticated have no truncate, the public profile is select only", async () => {
  const privileges = await db.query<{
    relname: string;
    relkind: string;
    anon_truncate: boolean;
    auth_truncate: boolean;
    anon_select: boolean;
    auth_insert: boolean;
  }>(
    `select c.relname, c.relkind,
       has_table_privilege('anon', c.oid, 'TRUNCATE') as anon_truncate,
       has_table_privilege('authenticated', c.oid, 'TRUNCATE') as auth_truncate,
       has_table_privilege('anon', c.oid, 'SELECT') as anon_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') as auth_insert
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'v')
     order by c.relname`,
  );
  expect(privileges.rows.length).toBeGreaterThan(0);
  for (const row of privileges.rows) {
    expect(row.anon_truncate, row.relname).toBe(false);
    expect(row.auth_truncate, row.relname).toBe(false);
  }
  const view = privileges.rows.find((row) => row.relname === "profiles_public");
  expect(view).toMatchObject({ anon_select: true, auth_insert: false });
});

test("a signed-in user cannot change their own role", async () => {
  await scenario(async () => {
    await insertUser(OTHER, "Cem");

    await asRole("authenticated", OTHER);
    await expectRejected(() => db.query("update profiles set role = 'admin' where id = $1", [OTHER]));

    const unchanged = await db.query<{ role: string }>("select role::text as role from profiles where id = $1", [
      OTHER,
    ]);
    expect(unchanged.rows[0].role).toBe("user");

    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    await db.query("select set_config('request.jwt.claims', '', true)");
    await db.query("update profiles set role = 'admin' where id = $1", [OTHER]);
    const promoted = await db.query<{ role: string }>("select role::text as role from profiles where id = $1", [
      OTHER,
    ]);
    expect(promoted.rows[0].role).toBe("admin");
  });
});

test("purchase requests stay pending, on the buyer, and off the seller's own listing", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(BUYER, "Bea");
    await insertUser(OTHER, "Cem");
    const listing = await insertListing({ sellerId: SELLER, status: "published" });
    const listingId = listing.rows[0].id;

    await asRole("authenticated", BUYER);
    await expectRejected(() =>
      db.query(
        `insert into purchase_requests (
          listing_id, buyer_id, buyer_name, buyer_email, delivery_country, status
        ) values ($1, $2, 'Bea', 'bea@example.com', 'FR', 'accepted')`,
        [listingId, BUYER],
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into purchase_requests (
          listing_id, buyer_id, buyer_name, buyer_email, delivery_country
        ) values ($1, $2, 'Cem', 'cem@example.com', 'DE')`,
        [listingId, OTHER],
      ),
    );

    await asRole("authenticated", SELLER);
    await expectRejected(() =>
      db.query(
        `insert into purchase_requests (
          listing_id, buyer_id, buyer_name, buyer_email, delivery_country
        ) values ($1, $2, 'Ada', 'ada@example.com', 'DE')`,
        [listingId, SELLER],
      ),
    );
  });
});

test("the seller cannot set inspection status, republish a hidden listing, or mark exif stripped", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(ADMIN, "Admin", "admin");
    const listing = await insertListing({ title: "Cobot", status: "draft" });
    const listingId = listing.rows[0].id;
    await readyDealer(SELLER, listingId);

    await asRole("authenticated", SELLER);
    const published = await db.query("update listings set status = 'published' where id = $1", [listingId]);
    expect(published.rowCount).toBe(1);
    await expectRejected(() =>
      db.query("update listings set inspection_status = 'coming_soon' where id = $1", [listingId]),
    );
    await expectRejected(() =>
      db.query("update listings set status = 'hidden' where id = $1", [listingId]),
    );

    const media = await db.query<{ id: string }>(
      `insert into listing_media (listing_id, storage_path, exif_stripped, sort)
       values ($1, 'listings/own/1.jpg', false, 0)
       returning id`,
      [listingId],
    );
    await expectRejected(() =>
      db.query("update listing_media set exif_stripped = true where id = $1", [media.rows[0].id]),
    );
    await expectRejected(() =>
      db.query(
        `insert into listing_media (listing_id, storage_path, exif_stripped, sort)
         values ($1, 'listings/own/2.jpg', true, 1)`,
        [listingId],
      ),
    );

    await asRole("authenticated", ADMIN, "aal1");
    const blockedInspection = await db.query(
      "update listings set inspection_status = 'coming_soon' where id = $1",
      [listingId],
    );
    expect(blockedInspection.rowCount).toBe(0);
    const blockedHide = await db.query("update listings set status = 'hidden' where id = $1", [listingId]);
    expect(blockedHide.rowCount).toBe(0);
    await db.exec("reset role");
    const unchanged = await db.query<{ status: string; inspection_status: string }>(
      `select status::text as status, inspection_status::text as inspection_status
       from listings where id = $1`,
      [listingId],
    );
    // Händler-Inserat aus dem Entwurf bleibt in der Prüfung und ist ohne aal2 nicht sichtbar.
    expect(unchanged.rows[0]).toEqual({ status: "pending_review", inspection_status: "none" });

    await asRole("authenticated", ADMIN, "aal2");
    await db.query("update listings set status = 'hidden' where id = $1", [listingId]);
    await asRole("authenticated", SELLER);
    await expectRejected(() =>
      db.query("update listings set status = 'published' where id = $1", [listingId]),
    );

    await asRole("authenticated", ADMIN, "aal2");
    const inspected = await db.query(
      "update listings set inspection_status = 'coming_soon', status = 'published' where id = $1",
      [listingId],
    );
    expect(inspected.rowCount).toBe(1);
    const stripped = await db.query("update listing_media set exif_stripped = true where id = $1", [
      media.rows[0].id,
    ]);
    expect(stripped.rowCount).toBe(1);
  });
});

test("a seller cannot move a listing out of hidden by any status", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(ADMIN, "Admin", "admin");
    const listing = await insertListing({ title: "Cobot", status: "published" });
    const listingId = listing.rows[0].id;

    await asRole("authenticated", SELLER);
    await expectRejected(() => db.query("update listings set status = 'hidden' where id = $1", [listingId]));

    await asRole("authenticated", ADMIN, "aal1");
    const blockedHide = await db.query("update listings set status = 'hidden' where id = $1", [listingId]);
    expect(blockedHide.rowCount).toBe(0);
    const stillPublished = await db.query<{ status: string }>(
      "select status::text as status from listings where id = $1",
      [listingId],
    );
    expect(stillPublished.rows[0]?.status).toBe("published");

    await asRole("authenticated", ADMIN, "aal2");
    const hidden = await db.query("update listings set status = 'hidden' where id = $1", [listingId]);
    expect(hidden.rowCount).toBe(1);

    await asRole("authenticated", SELLER);
    for (const status of ["draft", "published", "paused", "sold", "expired"]) {
      await expectRejected(() => db.query("update listings set status = $2 where id = $1", [listingId, status]));
    }
    const renamed = await db.query("update listings set title = 'Weiterhin versteckt' where id = $1", [listingId]);
    expect(renamed.rowCount).toBe(1);

    await asRole("authenticated", ADMIN, "aal1");
    for (const status of ["draft", "published", "paused", "sold", "expired"]) {
      const blocked = await db.query("update listings set status = $2 where id = $1", [listingId, status]);
      expect(blocked.rowCount).toBe(0);
    }
    await db.exec("reset role");
    const stillHidden = await db.query<{ status: string }>(
      "select status::text as status from listings where id = $1",
      [listingId],
    );
    expect(stillHidden.rows[0]?.status).toBe("hidden");

    await asRole("authenticated", ADMIN, "aal2");
    const drafted = await db.query("update listings set status = 'draft' where id = $1", [listingId]);
    expect(drafted.rowCount).toBe(1);
    await db.query("update listings set status = 'hidden' where id = $1", [listingId]);

    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    await db.query("select set_config('request.jwt.claims', '', true)");
    const byService = await db.query("update listings set status = 'sold' where id = $1", [listingId]);
    expect(byService.rowCount).toBe(1);
  });
});

test("the owner may set a sold listing back to published, another user may not", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await db.query(
      "update profiles set created_at = now() - interval '40 days' where id = $1",
      [SELLER],
    );
    await insertListing({ sellerId: SELLER, status: "published", title: "Bestand" });
    await insertUser(OTHER, "Cem");
    const listing = await insertListing({ sellerId: SELLER, status: "sold", title: "Verkauft" });
    const listingId = listing.rows[0].id;

    await asRole("authenticated", OTHER);
    const blocked = await db.query("update listings set status = 'published' where id = $1", [listingId]);
    expect(blocked.rowCount).toBe(0);

    await db.exec("reset role");
    const stillSold = await db.query<{ status: string }>(
      "select status::text as status from listings where id = $1",
      [listingId],
    );
    expect(stillSold.rows[0]?.status).toBe("sold");

    await asRole("authenticated", SELLER);
    const restored = await db.query("update listings set status = 'published' where id = $1", [listingId]);
    expect(restored.rowCount).toBe(1);

    await db.exec("reset role");
    const stored = await db.query<{ status: string }>(
      "select status::text as status from listings where id = $1",
      [listingId],
    );
    expect(stored.rows[0]?.status).toBe("published");
  });
});

test("a seller can pause and publish again, anon does not see paused", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    const listing = await insertListing({ sellerId: SELLER, status: "published", title: "Sichtbar" });
    const listingId = listing.rows[0].id;
    await readyDealer(SELLER, listingId);

    await asRole("authenticated", SELLER);
    const paused = await db.query("update listings set status = 'paused' where id = $1", [listingId]);
    expect(paused.rowCount).toBe(1);
    const resumed = await db.query("update listings set status = 'published' where id = $1", [listingId]);
    expect(resumed.rowCount).toBe(1);
    await db.query("update listings set status = 'paused' where id = $1", [listingId]);

    await asRole("anon");
    const visible = await db.query("select id from listings where id = $1", [listingId]);
    expect(visible.rows).toEqual([]);
    const published = await db.query<{ title: string }>("select title from listings");
    expect(published.rows.map((row) => row.title)).not.toContain("Sichtbar");
  });
});

test("anon and authenticated without a uid do not get the privilege exception", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    const listing = await insertListing({ sellerId: SELLER, status: "published" });
    const listingId = listing.rows[0].id;

    await db.query("select set_config('request.jwt.claims', '', true)");
    await db.exec("grant update on public.listings to anon, authenticated");
    await db.exec("grant update (role) on public.profiles to anon, authenticated");
    await db.exec(
      "create policy listings_probe_update on public.listings for update to anon, authenticated using (true) with check (true)",
    );
    await db.exec(
      "create policy profiles_probe_role on public.profiles for update to anon, authenticated using (true) with check (true)",
    );

    await asRole("anon");
    await expectRejected(() =>
      db.query("update listings set inspection_status = 'coming_soon' where id = $1", [listingId]),
    );
    await expectRejected(() => db.query("update listings set status = 'hidden' where id = $1", [listingId]));
    await expectRejected(() => db.query("update profiles set role = 'admin' where id = $1", [SELLER]));

    await asRole("authenticated");
    await expectRejected(() =>
      db.query("update listings set inspection_status = 'coming_soon' where id = $1", [listingId]),
    );
    await expectRejected(() => db.query("update listings set status = 'hidden' where id = $1", [listingId]));
  });
});

test("a forged service_role jwt claim without the service_role db role has no extended rights", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    const listing = await insertListing({ sellerId: SELLER, status: "published" });
    const listingId = listing.rows[0].id;
    const media = await db.query<{ id: string }>(
      `insert into listing_media (listing_id, storage_path, exif_stripped, sort)
       values ($1, 'listings/own/forged.jpg', false, 0)
       returning id`,
      [listingId],
    );
    const mediaId = media.rows[0].id;

    await db.exec("grant update on public.listings to anon, authenticated");
    await db.exec("grant update on public.listing_media to anon, authenticated");
    await db.exec("grant update (role) on public.profiles to anon, authenticated");
    await db.exec(
      "create policy listings_forged_update on public.listings for update to anon, authenticated using (true) with check (true)",
    );
    await db.exec(
      "create policy listing_media_forged_update on public.listing_media for update to anon, authenticated using (true) with check (true)",
    );
    await db.exec(
      "create policy profiles_forged_role on public.profiles for update to anon, authenticated using (true) with check (true)",
    );

    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [SELLER]);
    await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', true)`);
    await db.exec("set local role authenticated");

    const session = await db.query<{ db_role: string; claim: string | null }>(
      `select current_user as db_role, auth.jwt()->>'role' as claim`,
    );
    expect(session.rows[0]).toEqual({ db_role: "authenticated", claim: "service_role" });

    await expectRejected(() =>
      db.query("update listings set inspection_status = 'coming_soon' where id = $1", [listingId]),
    );
    await expectRejected(() => db.query("update listings set status = 'hidden' where id = $1", [listingId]));
    await expectRejected(() =>
      db.query("update listing_media set exif_stripped = true where id = $1", [mediaId]),
    );
    await expectRejected(() => db.query("update profiles set role = 'admin' where id = $1", [SELLER]));

    const paused = await db.query("update listings set status = 'paused' where id = $1", [listingId]);
    expect(paused.rowCount).toBe(1);

    const unchanged = await db.query<{
      inspection_status: string;
      status: string;
      role: string;
      exif_stripped: boolean;
    }>(
      `select
         (select inspection_status::text from listings where id = $1) as inspection_status,
         (select status::text from listings where id = $1) as status,
         (select role::text from profiles where id = $2) as role,
         (select exif_stripped from listing_media where id = $3) as exif_stripped`,
      [listingId, SELLER, mediaId],
    );
    expect(unchanged.rows[0]).toEqual({
      inspection_status: "none",
      status: "paused",
      role: "user",
      exif_stripped: false,
    });

    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claims', '', true)");
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    const cleared = await db.query<{ claim: string | null }>(`select auth.jwt()->>'role' as claim`);
    expect(cleared.rows[0]?.claim ?? null).toBeNull();
    await db.exec("set local role service_role");
    const who = await db.query<{ db_role: string }>("select current_user as db_role");
    expect(who.rows[0]?.db_role).toBe("service_role");
    const privileged = await db.query(
      "update listings set inspection_status = 'coming_soon', status = 'published' where id = $1",
      [listingId],
    );
    expect(privileged.rowCount).toBe(1);
  });

  const bodies = await db.query<{ proname: string; prosrc: string }>(
    `select p.proname, p.prosrc
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('protect_profile_role', 'protect_listing_fields', 'protect_listing_media_fields')
     order by p.proname`,
  );
  expect(bodies.rows.map((row) => row.proname)).toEqual([
    "protect_listing_fields",
    "protect_listing_media_fields",
    "protect_profile_role",
  ]);
  for (const row of bodies.rows) {
    expect(row.prosrc, row.proname).not.toContain("service_role");
    expect(row.prosrc, row.proname).not.toContain("auth.jwt()");
    expect(row.prosrc, row.proname).toContain("current_user not in ('anon', 'authenticated')");
  }

  const policies = await db.query<{ qual: string | null; with_check: string | null }>(
    "select qual, with_check from pg_policies where schemaname = 'public'",
  );
  for (const policy of policies.rows) {
    expect(policy.qual ?? "").not.toContain("service_role");
    expect(policy.with_check ?? "").not.toContain("service_role");
  }
});

test("a new storage path clears exif_stripped unless an admin or the service role sets it", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "user", "haendler");
    await insertUser(ADMIN, "Admin", "admin");
    const listing = await insertListing({ status: "published" });
    const media = await db.query<{ id: string }>(
      `insert into listing_media (listing_id, storage_path, exif_stripped, sort)
       values ($1, 'listings/own/1.jpg', false, 0)
       returning id`,
      [listing.rows[0].id],
    );
    const mediaId = media.rows[0].id;

    await asRole("authenticated", ADMIN, "aal1");
    const blockedExif = await db.query(
      "update listing_media set exif_stripped = true where id = $1",
      [mediaId],
    );
    expect(blockedExif.rowCount).toBe(0);
    const stillPlain = await db.query<{ exif_stripped: boolean }>(
      "select exif_stripped from listing_media where id = $1",
      [mediaId],
    );
    expect(stillPlain.rows[0]?.exif_stripped).toBe(false);

    await asRole("authenticated", ADMIN, "aal2");
    await db.query("update listing_media set exif_stripped = true where id = $1", [mediaId]);

    await asRole("authenticated", SELLER);
    await db.query("update listing_media set storage_path = 'listings/own/replaced.jpg' where id = $1", [mediaId]);
    const cleared = await db.query<{ exif_stripped: boolean; storage_path: string }>(
      "select exif_stripped, storage_path from listing_media where id = $1",
      [mediaId],
    );
    expect(cleared.rows[0]).toEqual({
      exif_stripped: false,
      storage_path: "listings/own/replaced.jpg",
    });

    await db.query(
      "update listing_media set storage_path = 'listings/own/again.jpg', exif_stripped = true where id = $1",
      [mediaId],
    );
    const forced = await db.query<{ exif_stripped: boolean }>(
      "select exif_stripped from listing_media where id = $1",
      [mediaId],
    );
    expect(forced.rows[0].exif_stripped).toBe(false);

    await asRole("authenticated", ADMIN, "aal1");
    const blockedPath = await db.query(
      "update listing_media set storage_path = 'listings/own/aal1.jpg', exif_stripped = true where id = $1",
      [mediaId],
    );
    expect(blockedPath.rowCount).toBe(0);
    const unchangedByAal1 = await db.query<{ exif_stripped: boolean; storage_path: string }>(
      "select exif_stripped, storage_path from listing_media where id = $1",
      [mediaId],
    );
    expect(unchangedByAal1.rows[0]).toEqual({
      exif_stripped: false,
      storage_path: "listings/own/again.jpg",
    });

    await asRole("authenticated", ADMIN, "aal2");
    await db.query(
      "update listing_media set storage_path = 'listings/own/admin.jpg', exif_stripped = true where id = $1",
      [mediaId],
    );
    const kept = await db.query<{ exif_stripped: boolean }>(
      "select exif_stripped from listing_media where id = $1",
      [mediaId],
    );
    expect(kept.rows[0].exif_stripped).toBe(true);

    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    await db.query("select set_config('request.jwt.claims', '', true)");
    await db.query("update listing_media set storage_path = 'listings/own/service.jpg' where id = $1", [mediaId]);
    const serviceKept = await db.query<{ exif_stripped: boolean; storage_path: string }>(
      "select exif_stripped, storage_path from listing_media where id = $1",
      [mediaId],
    );
    expect(serviceKept.rows[0]).toEqual({
      exif_stripped: true,
      storage_path: "listings/own/service.jpg",
    });
  });
});

test("service_role receives explicit grants and new functions are not executable by public", async () => {
  const owner = await db.query<{ owner: string }>(
    `select pg_get_userbyid(c.relowner) as owner
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relname = 'listings'`,
  );
  expect(owner.rows[0].owner).toBe("emporobot_migrator");

  const grants = await db.query<{
    select: boolean;
    insert: boolean;
    update: boolean;
    delete: boolean;
    truncate: boolean;
  }>(
    `select
       has_table_privilege('service_role', 'public.listings', 'SELECT') as select,
       has_table_privilege('service_role', 'public.listings', 'INSERT') as insert,
       has_table_privilege('service_role', 'public.listings', 'UPDATE') as update,
       has_table_privilege('service_role', 'public.listings', 'DELETE') as delete,
       has_table_privilege('service_role', 'public.listings', 'TRUNCATE') as truncate`,
  );
  expect(grants.rows[0]).toEqual({
    select: true,
    insert: true,
    update: true,
    delete: true,
    truncate: true,
  });
  const view = await db.query<{ select: boolean }>(
    "select has_table_privilege('service_role', 'public.profiles_public', 'SELECT') as select",
  );
  expect(view.rows[0].select).toBe(true);

  await scenario(async () => {
    await db.exec("set local role emporobot_migrator");
    await db.exec("create table public.service_role_probe (id integer)");
    const future = await db.query<{ select: boolean }>(
      "select has_table_privilege('service_role', 'public.service_role_probe', 'SELECT') as select",
    );
    expect(future.rows[0].select).toBe(true);

    await db.exec(
      "create function public.default_acl_probe() returns integer language sql set search_path = '' as $$ select 1 $$",
    );
    const executable = await db.query<{ allowed: boolean }>(
      "select has_function_privilege('public', 'public.default_acl_probe()', 'EXECUTE') as allowed",
    );
    expect(executable.rows[0].allowed).toBe(false);
  });
});

test("is_admin is security definer with an empty search path", async () => {
  const fn = await db.query<{
    proname: string;
    prosecdef: boolean;
    provolatile: string;
    proconfig: string[] | null;
    args: string;
  }>(
    `select p.proname, p.prosecdef, p.provolatile, p.proconfig,
            pg_get_function_identity_arguments(p.oid) as args
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('has_role', 'is_admin')
     order by p.proname`,
  );
  expect(fn.rows.map((row) => row.proname)).toEqual(["has_role", "is_admin"]);
  for (const row of fn.rows) {
    expect(row.prosecdef, row.proname).toBe(true);
    expect(row.provolatile, row.proname).toBe("s");
    expect(row.proconfig?.join(" "), row.proname).toMatch(/search_path=/);
  }
  expect(fn.rows[0]?.args).toBe("requested_role text");
  expect(fn.rows[1]?.args).toBe("");

  const index = await db.query(
    `select 1 from pg_indexes
     where schemaname = 'public' and indexname = 'listings_status_created_at_idx'`,
  );
  expect(index.rows).toHaveLength(1);
});
