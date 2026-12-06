import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

const DEALER = "11111111-1111-4111-8111-111111111111";
const PRIVATE = "22222222-2222-4222-8222-222222222222";
const QUIET = "33333333-3333-4333-8333-333333333333";
const SUSPENDED = "44444444-4444-4444-8444-444444444444";
const RESTRICTED = "55555555-5555-4555-8555-555555555555";

let db: PGlite;
let categoryId: string;

beforeAll(async () => {
  db = await createMigratedDb();
  const category = await db.query<{ id: string }>("select id from categories where slug = 'industrial'");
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

async function asRole(role: "anon" | "authenticated", userId?: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    userId ? JSON.stringify({ sub: userId }) : "",
  ]);
  await db.exec(`set local role ${role}`);
}

async function insertUser(
  id: string,
  name: string,
  sellerType: "privat" | "haendler",
  extra: { company?: string | null; vat?: string | null; city?: string | null } = {},
) {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `update profiles
     set display_name = $2, seller_type = $3, company_name = $4, vat_id = $5, country = 'DE', city = $6
     where id = $1`,
    [id, name, sellerType, extra.company ?? null, extra.vat ?? null, extra.city ?? null],
  );
}

async function insertListing(input: { sellerId: string; title: string; status: string }) {
  const result = await db.query<{ id: string }>(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city,
      shipping_options, status
    ) values (
      $1, $2, 'good_used', $3, 'Betriebsbereit.', 'used',
      2850000, 'EUR', 'DE', 'Bonn', '[]'::jsonb, $4
    ) returning id`,
    [input.sellerId, categoryId, input.title, input.status],
  );
  return result.rows[0]?.id ?? "";
}

async function insertImage(listingId: string, path: string, position: number, isCover: boolean) {
  await db.query(
    `insert into listing_images (listing_id, storage_path, file_name, position, is_cover)
     values ($1, $2, 'photo.jpg', $3, $4)`,
    [listingId, path, position, isCover],
  );
}

test("anon sees only published listings and their images", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Ada Handel", "haendler", { company: "Ada Robotics", vat: "DE123456789", city: "Bonn" });
    const published = await insertListing({ sellerId: DEALER, title: "Sichtbar", status: "published" });
    await insertImage(published, "pub/cover.jpg", 1, false);
    await insertImage(published, "pub/first.jpg", 0, true);
    const hiddenStatuses = ["draft", "pending_review", "paused", "sold", "hidden", "expired"] as const;
    for (const status of hiddenStatuses) {
      const id = await insertListing({ sellerId: DEALER, title: status, status });
      await insertImage(id, `${status}.jpg`, 0, true);
    }

    await asRole("anon");
    const listings = await db.query<{ title: string }>("select title from listings order by title");
    expect(listings.rows.map((row) => row.title)).toEqual(["Sichtbar"]);
    const images = await db.query<{ storage_path: string; is_cover: boolean; position: number }>(
      "select storage_path, is_cover, position from listing_images order by position",
    );
    expect(images.rows).toEqual([
      { storage_path: "pub/first.jpg", is_cover: true, position: 0 },
      { storage_path: "pub/cover.jpg", is_cover: false, position: 1 },
    ]);
  });
});

test("anon receives only the public seller fields, and private accounts hide company data", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Ada Handel", "haendler", { company: "Ada Robotics", vat: "DE123456789", city: "Bonn" });
    await insertUser(PRIVATE, "Bea Privat", "privat", { company: "Nicht zeigen", vat: "DE000", city: "Köln" });
    await insertListing({ sellerId: DEALER, title: "Händlerrobot", status: "published" });
    await insertListing({ sellerId: PRIVATE, title: "Privatrobot", status: "published" });

    await asRole("anon");
    const rows = await db.query<{
      user_id: string;
      display_name: string;
      account_type: string;
      company_name: string | null;
      vat_id: string | null;
      country_code: string;
      city: string | null;
    }>("select * from get_public_seller_profiles($1::uuid[]) order by display_name", [
      [DEALER, PRIVATE],
    ]);
    expect(rows.fields.map((field) => field.name)).toEqual([
      "user_id",
      "display_name",
      "account_type",
      "company_name",
      "vat_id",
      "country_code",
      "city",
    ]);
    expect(rows.rows).toEqual([
      {
        user_id: DEALER,
        display_name: "Ada Handel",
        account_type: "dealer",
        company_name: "Ada Robotics",
        vat_id: "DE123456789",
        country_code: "DE",
        city: "Bonn",
      },
      {
        user_id: PRIVATE,
        display_name: "Bea Privat",
        account_type: "private",
        company_name: null,
        vat_id: null,
        country_code: "DE",
        city: "Köln",
      },
    ]);
  });
});

test("anon gets no profile for accounts without a published listing and cannot read private columns", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Ada Handel", "haendler", { company: "Ada Robotics", vat: "DE123" });
    await insertUser(QUIET, "Cem Still", "privat", { company: "Geheim", vat: "DE999", city: "Hamburg" });
    await insertListing({ sellerId: DEALER, title: "Sichtbar", status: "published" });
    await insertListing({ sellerId: QUIET, title: "Entwurf", status: "draft" });

    await asRole("anon");
    const lookup = await db.query<{ user_id: string }>(
      "select user_id from get_public_seller_profiles($1::uuid[])",
      [[DEALER, QUIET]],
    );
    expect(lookup.rows.map((row) => row.user_id)).toEqual([DEALER]);
    const view = await db.query<{ display_name: string }>("select display_name from profiles_public order by display_name");
    expect(view.rows.map((row) => row.display_name)).toEqual(["Ada Handel"]);
    expect(view.fields.map((field) => field.name)).not.toContain("role");
    expect(view.fields.map((field) => field.name)).not.toContain("company_name");
    expect(view.fields.map((field) => field.name)).not.toContain("vat_id");
    await expectRejected(() => db.query("select role, company_name, vat_id, city from profiles"));
    await expectRejected(() => db.query("select status from account_states"));
    await expectRejected(() => db.query("select email from auth.users"));

    const empty = await db.query("select user_id from get_public_seller_profiles(null::uuid[])");
    expect(empty.rows).toEqual([]);
  });
});

test("suspended and restricted sellers stay out of the public lookup and the catalog", async () => {
  await scenario(async () => {
    await insertUser(SUSPENDED, "Gesperrt", "haendler", { company: "Stop GmbH", vat: "DE1" });
    await insertUser(RESTRICTED, "Eingeschränkt", "privat");
    await insertUser(DEALER, "Ada Handel", "haendler", { company: "Ada Robotics" });
    await db.query("insert into account_states (user_id, status) values ($1, 'suspended')", [SUSPENDED]);
    await db.query("insert into account_states (user_id, status) values ($1, 'restricted')", [RESTRICTED]);
    await insertListing({ sellerId: SUSPENDED, title: "Gesperrtes Inserat", status: "published" });
    await insertListing({ sellerId: RESTRICTED, title: "Eingeschränktes Inserat", status: "published" });
    await insertListing({ sellerId: DEALER, title: "Sichtbar", status: "published" });

    await asRole("anon");
    const listings = await db.query<{ title: string }>("select title from listings order by title");
    expect(listings.rows.map((row) => row.title)).toEqual(["Sichtbar"]);
    const sellers = await db.query<{ display_name: string }>(
      "select display_name from get_public_seller_profiles($1::uuid[]) order by display_name",
      [[SUSPENDED, RESTRICTED, DEALER]],
    );
    expect(sellers.rows.map((row) => row.display_name)).toEqual(["Ada Handel"]);
    const view = await db.query<{ display_name: string }>("select display_name from profiles_public order by display_name");
    expect(view.rows.map((row) => row.display_name)).toEqual(["Ada Handel"]);
  });
});

test("anon does not see unpublished, DSA-removed or blocked listings in the public catalog select", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Ada Handel", "haendler", { company: "Ada Robotics", vat: "DE123", city: "Bonn" });
    await insertUser(SUSPENDED, "Gesperrt", "haendler", { company: "Stop GmbH", vat: "DE1" });
    await insertUser(RESTRICTED, "Eingeschränkt", "privat");
    await db.query("insert into account_states (user_id, status) values ($1, 'suspended')", [SUSPENDED]);
    await db.query("insert into account_states (user_id, status) values ($1, 'restricted')", [RESTRICTED]);
    await insertListing({ sellerId: DEALER, title: "Sichtbar", status: "published" });
    const removed = await insertListing({ sellerId: DEALER, title: "DSA entfernt", status: "hidden" });
    await db.query("update listings set removed_at = now() where id = $1", [removed]);
    for (const status of ["draft", "pending_review", "paused", "sold", "expired"] as const) {
      await insertListing({ sellerId: DEALER, title: status, status });
    }
    await insertListing({ sellerId: SUSPENDED, title: "Gesperrtes Inserat", status: "published" });
    await insertListing({ sellerId: RESTRICTED, title: "Eingeschränktes Inserat", status: "published" });

    await asRole("anon");
    const listings = await db.query<{ title: string; removed_at: string | null }>(
      `select title, removed_at
       from listings
       order by title`,
    );
    expect(listings.rows.map((row) => row.title)).toEqual(["Sichtbar"]);
    expect(listings.rows.every((row) => row.removed_at == null)).toBe(true);
    const columns = listings.fields.map((field) => field.name);
    for (const forbidden of ["email", "phone", "street", "role"]) {
      expect(columns, forbidden).not.toContain(forbidden);
    }
  });
});

test("the public seller function is definer-only and not executable by public", async () => {
  const fn = await db.query<{ proname: string; prosecdef: boolean; proconfig: string[] | null }>(
    `select p.proname, p.prosecdef, p.proconfig
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('get_public_seller_profiles', 'seller_is_publicly_listed')
     order by p.proname`,
  );
  expect(fn.rows.map((row) => row.proname)).toEqual(["get_public_seller_profiles", "seller_is_publicly_listed"]);
  for (const row of fn.rows) {
    expect(row.prosecdef, row.proname).toBe(true);
    expect(row.proconfig?.join(" "), row.proname).toMatch(/search_path=/);
  }
  const grants = await db.query<{ name: string; pub: boolean; anon: boolean; auth: boolean }>(
    `select p.proname as name,
            has_function_privilege('public', p.oid, 'EXECUTE') as pub,
            has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('get_public_seller_profiles', 'seller_is_publicly_listed')
     order by p.proname`,
  );
  for (const row of grants.rows) {
    expect(row, row.name).toMatchObject({ pub: false, anon: true, auth: true });
  }
});
