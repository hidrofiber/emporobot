import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

const SELLER = "a2000000-0000-4000-8000-000000000001";
const DEALER = "a2000000-0000-4000-8000-000000000002";
const NEWBIE = "a2000000-0000-4000-8000-000000000003";
const OTHER = "a2000000-0000-4000-8000-000000000004";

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
  sellerType: "privat" | "haendler" = "privat",
  createdAt = "now()",
) {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${name}@example.com`]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role, created_at)
     values ($1, $2, $3, 'DE', 'de', 'EUR', 'user', ${createdAt})
     on conflict (id) do update set
       display_name = excluded.display_name,
       seller_type = excluded.seller_type,
       created_at = excluded.created_at`,
    [id, name, sellerType],
  );
}

async function completeDealer(sellerId: string, listingIds: string[]) {
  await db.query(
    `update profiles set
       company_name = 'Dealer GmbH', legal_form = 'GmbH', street = 'Hafenweg 4',
       postal_code = '53111', city = 'Bonn', trader_email = 'dealer@example.com',
       offers_lawful_goods = true
     where id = $1`,
    [sellerId],
  );
  for (const listingId of listingIds) {
    await db.query(
      `insert into listing_product_safety (
         listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
         manufacturer_in_eu, product_identifier, safety_warnings
       ) values ($1, 'Werk', 'Hafenweg 4, Bonn', 'safety@example.com', true, 'HX-1', 'Betriebsanleitung beachten.')
       on conflict (listing_id) do nothing`,
      [listingId],
    );
  }
}

async function insertDraft(sellerId: string, title: string) {
  const listing = await db.query<{ id: string }>(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city, shipping_options, status
    ) values (
      $1, $2, 'good_used', $3, 'Beschreibung', 'used',
      1000, 'EUR', 'DE', 'Bonn', '["pickup"]'::jsonb, 'draft'
    ) returning id`,
    [sellerId, categoryId, title],
  );
  return listing.rows[0]!.id;
}

test("authenticated can update profile fields and cannot change role or account state", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await asRole("authenticated", SELLER);
    const saved = await db.query(
      `update profiles
       set display_name = 'Ada Neu', company_name = 'Ada GmbH', vat_id = 'DE123', country = 'AT'
       where id = $1`,
      [SELLER],
    );
    expect(saved.rowCount).toBe(1);
    await expectRejected(() => db.query("update profiles set role = 'admin' where id = $1", [SELLER]));
    await expectRejected(() =>
      db.query("update account_states set status = 'suspended' where user_id = $1", [SELLER]),
    );
    await db.exec("reset role");
    const row = await db.query<{ display_name: string; role: string; company_name: string }>(
      "select display_name, role::text as role, company_name from profiles where id = $1",
      [SELLER],
    );
    expect(row.rows[0]).toEqual({ display_name: "Ada Neu", role: "user", company_name: "Ada GmbH" });
  });
});

test("a dealer or new account cannot publish past review, and review blocks pause and delete", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Dealer", "haendler");
    await insertUser(SELLER, "Veteran", "privat", "now() - interval '40 days'");
    await insertUser(NEWBIE, "Newbie", "privat");
    const dealerDraft = await insertDraft(DEALER, "Haendler");
    await db.query(
      `update profiles set
         company_name = 'Dealer GmbH', legal_form = 'GmbH', street = 'Hafenweg 4',
         postal_code = '53111', city = 'Bonn', trader_email = 'dealer@example.com',
         offers_lawful_goods = true
       where id = $1`,
      [DEALER],
    );
    await db.query(
      `insert into listing_product_safety (
         listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
         manufacturer_in_eu, product_identifier, safety_warnings
       ) values ($1, 'Werk', 'Hafenweg 4, Bonn', 'safety@example.com', true, 'HX-1', 'Betriebsanleitung beachten.')`,
      [dealerDraft],
    );
    const veteranLive = await insertDraft(SELLER, "Bestand");
    await db.query("update listings set status = 'published' where id = $1", [veteranLive]);
    const veteranNext = await insertDraft(SELLER, "Weiteres");
    const first = await insertDraft(NEWBIE, "Erstes");

    await asRole("authenticated", DEALER);
    await db.query("update listings set status = 'published' where id = $1", [dealerDraft]);
    await expectRejected(() => db.query("update listings set status = 'published' where id = $1", [dealerDraft]));
    await expectRejected(() => db.query("update listings set status = 'paused' where id = $1", [dealerDraft]));
    await expectRejected(() => db.query("delete from listings where id = $1", [dealerDraft]));

    await asRole("authenticated", SELLER);
    await db.query("update listings set status = 'published' where id = $1", [veteranNext]);
    await asRole("authenticated", NEWBIE);
    await db.query("update listings set status = 'published' where id = $1", [first]);

    await db.exec("reset role");
    const rows = await db.query<{ id: string; status: string }>(
      "select id, status::text as status from listings where id = any($1::uuid[])",
      [[dealerDraft, veteranNext, first, veteranLive]],
    );
    expect(rows.rows).toEqual(
      expect.arrayContaining([
        { id: dealerDraft, status: "pending_review" },
        { id: first, status: "pending_review" },
        { id: veteranNext, status: "published" },
        { id: veteranLive, status: "published" },
      ]),
    );
  });
});

test("the owner can pause and resume a published listing and strangers cannot read drafts", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "privat", "now() - interval '40 days'");
    await insertUser(OTHER, "Cem");
    const live = await insertDraft(SELLER, "Sichtbar");
    await db.query("update listings set status = 'published' where id = $1", [live]);
    await asRole("authenticated", SELLER);
    await db.query("update listings set status = 'paused' where id = $1", [live]);
    await db.query("update listings set status = 'published' where id = $1", [live]);
    const draft = await insertDraft(SELLER, "Entwurf");
    await db.query(
      `insert into listing_images (listing_id, storage_path, file_name, position, is_cover)
       values ($1, $2, 'foto.jpg', 0, true)`,
      [draft, `${SELLER}/${draft}/foto.jpg`],
    );

    await asRole("anon");
    const hidden = await db.query("select id from listings where id = $1", [draft]);
    expect(hidden.rows).toEqual([]);
    const hiddenImages = await db.query("select id from listing_images where listing_id = $1", [draft]);
    expect(hiddenImages.rows).toEqual([]);

    await asRole("authenticated", OTHER);
    const foreign = await db.query("select id from listing_images where listing_id = $1", [draft]);
    expect(foreign.rows).toEqual([]);
    await expectRejected(() =>
      db.query(
        `insert into listing_images (listing_id, storage_path, position, is_cover)
         values ($1, $2, 1, false)`,
        [draft, `${OTHER}/${draft}/fremd.jpg`],
      ),
    );

    await asRole("authenticated", SELLER);
    const own = await db.query("select file_name from listing_images where listing_id = $1", [draft]);
    expect(own.rows).toEqual([{ file_name: "foto.jpg" }]);
    await db.query("delete from listings where id = $1", [draft]);
  });
});

test("dealers and new accounts cannot bypass review through paused, and a live listing can be resumed", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Dealer", "haendler");
    await insertUser(NEWBIE, "Newbie", "privat");
    await insertUser(SELLER, "Veteran", "privat", "now() - interval '40 days'");

    const pausedDealer = await db.query<{ id: string }>(
      `insert into listings (
        seller_id, category_id, condition_code, title, description, offer_type,
        price_amount_minor, price_currency, location_country, location_city, shipping_options, status
      ) values (
        $1, $2, 'good_used', 'Pausiert neu', 'Beschreibung', 'used',
        1000, 'EUR', 'DE', 'Bonn', '["pickup"]'::jsonb, 'paused'
      ) returning id`,
      [DEALER, categoryId],
    );
    const dealerDraft = await insertDraft(DEALER, "Entwurf");
    const newbiePaused = await db.query<{ id: string }>(
      `insert into listings (
        seller_id, category_id, condition_code, title, description, offer_type,
        price_amount_minor, price_currency, location_country, location_city, shipping_options, status
      ) values (
        $1, $2, 'good_used', 'Neu pausiert', 'Beschreibung', 'used',
        1000, 'EUR', 'DE', 'Bonn', '["pickup"]'::jsonb, 'paused'
      ) returning id`,
      [NEWBIE, categoryId],
    );
    const live = await insertDraft(SELLER, "Schon online");
    await db.query("update listings set status = 'published' where id = $1", [live]);
    await completeDealer(DEALER, [pausedDealer.rows[0]!.id, dealerDraft]);

    await asRole("authenticated", DEALER);
    await db.query("update listings set published_at = now(), status = 'published' where id = $1", [
      pausedDealer.rows[0]!.id,
    ]);
    await db.query("update listings set status = 'paused' where id = $1", [dealerDraft]);
    await db.query("update listings set status = 'published' where id = $1", [dealerDraft]);
    await asRole("authenticated", NEWBIE);
    await db.query("update listings set status = 'published' where id = $1", [newbiePaused.rows[0]!.id]);
    await asRole("authenticated", SELLER);
    await db.query("update listings set status = 'paused' where id = $1", [live]);
    await db.query("update listings set status = 'published' where id = $1", [live]);

    await db.exec("reset role");
    const rows = await db.query<{ id: string; status: string; published_at: string | null }>(
      "select id, status::text as status, published_at::text as published_at from listings where id = any($1::uuid[])",
      [[pausedDealer.rows[0]!.id, dealerDraft, newbiePaused.rows[0]!.id, live]],
    );
    const byId = new Map(rows.rows.map((row) => [row.id, row]));
    expect(byId.get(pausedDealer.rows[0]!.id)?.status).toBe("pending_review");
    expect(byId.get(pausedDealer.rows[0]!.id)?.published_at).toBeNull();
    expect(byId.get(dealerDraft)?.status).toBe("pending_review");
    expect(byId.get(newbiePaused.rows[0]!.id)?.status).toBe("pending_review");
    expect(byId.get(live)?.status).toBe("published");
    expect(byId.get(live)?.published_at).not.toBeNull();
  });
});

test("a dealer cannot forge published_at and then skip review", async () => {
  await scenario(async () => {
    await insertUser(DEALER, "Dealer", "haendler");
    const id = await insertDraft(DEALER, "Pause");
    await completeDealer(DEALER, [id]);
    await asRole("authenticated", DEALER);
    await db.query("update listings set status = 'paused' where id = $1", [id]);
    await db.query("update listings set published_at = now() where id = $1", [id]);
    await db.exec("reset role");
    const stamped = await db.query<{ published_at: string | null }>(
      "select published_at::text as published_at from listings where id = $1",
      [id],
    );
    expect(stamped.rows[0]?.published_at).toBeNull();

    await asRole("authenticated", DEALER);
    await db.query("update listings set status = 'published' where id = $1", [id]);
    await db.exec("reset role");
    const after = await db.query<{ status: string; published_at: string | null }>(
      "select status::text as status, published_at::text as published_at from listings where id = $1",
      [id],
    );
    expect(after.rows[0]).toEqual({ status: "pending_review", published_at: null });
  });
});

test("a restricted account cannot create or publish a listing", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada", "privat", "now() - interval '40 days'");
    await insertDraft(SELLER, "Bestand");
    await db.query("update listings set status = 'published' where seller_id = $1", [SELLER]);
    const draft = await insertDraft(SELLER, "Entwurf");
    await db.query(
      "insert into account_states (user_id, status) values ($1, 'restricted')",
      [SELLER],
    );
    await asRole("authenticated", SELLER);
    await expectRejected(() => insertDraft(SELLER, "Neu"));
    await expectRejected(() => db.query("update listings set status = 'published' where id = $1", [draft]));
    const edited = await db.query("update listings set title = 'Weiter Entwurf' where id = $1", [draft]);
    expect(edited.rowCount).toBe(1);
  });
});

test("the owner can point a listing image at a new storage path and a stranger cannot", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await insertUser(OTHER, "Cem");
    const draft = await insertDraft(SELLER, "Drehen");
    const previous = `${SELLER}/${draft}/old.jpg`;
    const next = `${SELLER}/${draft}/turned.jpg`;
    await db.query(
      `insert into listing_images (listing_id, storage_path, file_name, position, is_cover)
       values ($1, $2, 'IMG_4770.jpeg', 0, true)`,
      [draft, previous],
    );

    await asRole("authenticated", SELLER);
    const replaced = await db.query("update listing_images set storage_path = $2 where listing_id = $1", [draft, next]);
    expect(replaced.rowCount).toBe(1);
    const added = await db.query(
      "insert into storage.objects (bucket_id, name) values ('listing-images', $1) returning id",
      [next],
    );
    expect(added.rowCount).toBe(1);
    await db.query("insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [previous]);
    const dropped = await db.query("delete from storage.objects where name = $1", [previous]);
    expect(dropped.rowCount).toBe(1);

    await asRole("authenticated", OTHER);
    const stolen = await db.query("update listing_images set storage_path = $2 where listing_id = $1", [
      draft,
      `${OTHER}/${draft}/stolen.jpg`,
    ]);
    expect(stolen.rowCount).toBe(0);
    const removed = await db.query("delete from storage.objects where name = $1", [next]);
    expect(removed.rowCount).toBe(0);

    await db.exec("reset role");
    const row = await db.query<{ storage_path: string }>("select storage_path from listing_images where listing_id = $1", [draft]);
    expect(row.rows).toEqual([{ storage_path: next }]);
    const objects = await db.query<{ name: string }>("select name from storage.objects where name = any($1::text[])", [
      [previous, next],
    ]);
    expect(objects.rows.map((item) => item.name)).toEqual([next]);
  });
});

test("listing image storage writes stay inside the caller folder", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await insertUser(OTHER, "Cem");
    await asRole("authenticated", SELLER);
    const own = await db.query(
      `insert into storage.objects (bucket_id, name) values ('listing-images', $1) returning id`,
      [`${SELLER}/listing/a.jpg`],
    );
    expect(own.rowCount).toBe(1);
    await expectRejected(() =>
      db.query("insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [
        `${OTHER}/listing/a.jpg`,
      ]),
    );
    await asRole("authenticated", OTHER);
    const stolen = await db.query("delete from storage.objects where name = $1", [`${SELLER}/listing/a.jpg`]);
    expect(stolen.rowCount).toBe(0);
    await asRole("authenticated", SELLER);
    const removed = await db.query("delete from storage.objects where name = $1", [`${SELLER}/listing/a.jpg`]);
    expect(removed.rowCount).toBe(1);
    await expectRejected(() =>
      db.query("insert into storage.objects (bucket_id, name) values ('listing-images', $1)", [
        `${SELLER}/../${OTHER}/secret.jpg`,
      ]),
    );

    await db.exec("reset role");
    const bucket = await db.query<{ public: boolean; file_size_limit: string; allowed_mime_types: string[] }>(
      "select public, file_size_limit::text, allowed_mime_types from storage.buckets where id = 'listing-images'",
    );
    expect(bucket.rows[0]).toEqual({
      public: true,
      file_size_limit: "8388608",
      allowed_mime_types: ["image/jpeg", "image/png", "image/webp"],
    });
  });
});
