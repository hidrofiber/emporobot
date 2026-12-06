import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const PRIVATE = "a3000000-0000-4000-8000-000000000001";
const DEALER = "a3000000-0000-4000-8000-000000000002";

let db: PGlite;
let categoryId: string;

beforeAll(async () => {
  db = await createMigratedDb();
  const category = await db.query<{ id: string }>("select id from categories where slug = 'industrial'");
  categoryId = category.rows[0]?.id ?? "";
  if (!categoryId) throw new Error("missing category");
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
  await expect(run()).rejects.toThrow(/plus_vat/);
  await db.exec("rollback to savepoint attempt");
}

async function insertUser(id: string, sellerType: "privat" | "haendler") {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@example.com`]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, $3, 'DE', 'de', 'EUR', 'user')
     on conflict (id) do update set seller_type = excluded.seller_type`,
    [id, sellerType, sellerType],
  );
}

async function insertListing(sellerId: string, vatMode: string) {
  return db.query(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city, shipping_options, vat_mode, status
    ) values (
      $1, $2, 'good_used', 'Arm', 'Beschreibung', 'used',
      1000, 'EUR', 'DE', 'Bonn', '["pickup"]'::jsonb, $3, 'draft'
    )`,
    [sellerId, categoryId, vatMode],
  );
}

test("the migration does not rewrite existing listing rows", async () => {
  const sql = await readFile(repoPath("supabase/migrations/20261205230000_plus_vat_dealers_only.sql"), "utf8");
  expect(sql.toLowerCase()).not.toMatch(/\b(update|delete)\s+public\.listings\b/);
});

test("plus_vat is stored for dealers and rejected for private sellers", async () => {
  await scenario(async () => {
    await insertUser(PRIVATE, "privat");
    await insertUser(DEALER, "haendler");
    await insertListing(DEALER, "plus_vat");
    await insertListing(PRIVATE, "private_no_vat");
    await expectRejected(() => insertListing(PRIVATE, "plus_vat"));
    await expectRejected(() =>
      db.query("update listings set vat_mode = 'plus_vat' where seller_id = $1", [PRIVATE]),
    );
  });
});

test("switching a dealer to private is blocked while a plus_vat listing exists", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "haendler");
    await insertListing(DEALER, "plus_vat");
    await expectRejected(() =>
      db.query("update profiles set seller_type = 'privat' where id = $1", [DEALER]),
    );
    const kept = await db.query<{ seller_type: string; vat_mode: string }>(
      `select profiles.seller_type::text as seller_type, listings.vat_mode
       from profiles join listings on listings.seller_id = profiles.id
       where profiles.id = $1`,
      [DEALER],
    );
    expect(kept.rows[0]).toEqual({ seller_type: "haendler", vat_mode: "plus_vat" });
    await db.query("update listings set vat_mode = 'private_no_vat' where seller_id = $1", [DEALER]);
    await db.query("update profiles set seller_type = 'privat' where id = $1", [DEALER]);
    const switched = await db.query<{ seller_type: string }>(
      "select seller_type::text as seller_type from profiles where id = $1",
      [DEALER],
    );
    expect(switched.rows[0]?.seller_type).toBe("privat");
  });
});

test("a private plus_vat row that already exists is left in place", async () => {
  await scenario(async () => {
    await insertUser(PRIVATE, "privat");
    await db.exec("alter table public.listings disable trigger listings_plus_vat_dealer");
    await insertListing(PRIVATE, "plus_vat");
    await db.exec("alter table public.listings enable trigger listings_plus_vat_dealer");
    const kept = await db.query<{ vat_mode: string }>(
      "select vat_mode from listings where seller_id = $1",
      [PRIVATE],
    );
    expect(kept.rows.map((row) => row.vat_mode)).toEqual(["plus_vat"]);
  });
});
