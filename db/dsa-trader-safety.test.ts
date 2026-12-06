import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

const SELLER = "11111111-1111-4111-8111-111111111111";
const BUYER = "22222222-2222-4222-8222-222222222222";
const ADMIN = "44444444-4444-4444-8444-444444444444";
const HASH = "a".repeat(64);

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

async function expectRejectedMatching(pattern: RegExp, run: () => Promise<unknown>) {
  await db.exec("savepoint attempt");
  await expect(run()).rejects.toThrow(pattern);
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

async function insertUser(id: string, name: string, sellerType: "privat" | "haendler" = "privat") {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${name}@example.com`]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, $3, 'DE', 'de', 'EUR', 'user')
     on conflict (id) do update set display_name = excluded.display_name, seller_type = excluded.seller_type`,
    [id, name, sellerType],
  );
}

async function insertListing(sellerId: string, status: string) {
  const listing = await db.query<{ id: string }>(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city, shipping_options, status
    ) values (
      $1, $2, 'good_used', 'Cobot', 'Beschreibung', 'used',
      1000, 'EUR', 'DE', 'Bonn', '["pickup"]'::jsonb, $3
    ) returning id`,
    [sellerId, categoryId, status],
  );
  return listing.rows[0]!.id;
}

function submitPublic(args: {
  ref: string;
  category?: string;
  statement?: string;
  name?: string | null;
  email?: string | null;
  faith?: boolean;
  hash?: string;
}) {
  return db.query<{ id: string }>(
    `select public.submit_public_content_report($1, $2, $3, $4, $5, $6, $7, $8, 'de') as id`,
    [
      args.ref,
      args.category ?? "other",
      "Sonstiges",
      args.statement ?? "Der Inhalt verstößt gegen die Regeln.",
      args.name === undefined ? "Ada" : args.name,
      args.email === undefined ? "ada@example.com" : args.email,
      args.faith ?? true,
      args.hash ?? HASH,
    ],
  );
}

test("a public notice is stored, opens a review, and keeps the client address out of the row", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    const listing = await insertListing(SELLER, "published");
    await asRole("anon");
    await expectRejectedMatching(/permission denied|42501/i, () =>
      submitPublic({ ref: `https://emporobot.com/de/angebot/?slug=${listing}` }),
    );

    await db.exec("reset role");
    const stored = await submitPublic({ ref: `https://emporobot.com/de/angebot/?slug=${listing}`, hash: "b".repeat(64) });
    const id = stored.rows[0]?.id ?? "";
    const row = await db.query<{ listing_id: string; rate_hash: string; content_ref: string }>(
      "select listing_id, rate_hash, content_ref from content_reports where id = $1",
      [id],
    );
    expect(row.rows[0]?.listing_id).toBe(listing);
    expect(row.rows[0]?.rate_hash).toBe("b".repeat(64));
    expect(row.rows[0]?.content_ref).not.toMatch(/\d{1,3}(\.\d{1,3}){3}/);
    const review = await db.query<{ reason: string }>(
      "select reason from listing_reviews where listing_id = $1 and status = 'open'",
      [listing],
    );
    expect(review.rows[0]?.reason).toBe("reported");
    const pepper = await db.query("select public.report_rate_pepper()");
    expect(String(pepper.rows[0] ? Object.values(pepper.rows[0])[0] : "")).toMatch(/[0-9a-f]{32,}/);
    await asRole("anon");
    await expectRejectedMatching(/permission denied|42501/i, () => db.query("select pepper from report_rate_pepper"));
    await expectRejectedMatching(/permission denied|42501/i, () => db.query("select public.report_rate_pepper()"));
  });
});

test("public notices require the article 16 fields and rate-limit a hash", async () => {
  await scenario(async () => {
    await expectRejectedMatching(/good faith required/, () => submitPublic({ ref: "https://emporobot.com/x", faith: false }));
    await expectRejectedMatching(/identity required/, () => submitPublic({ ref: "https://emporobot.com/x", name: null, email: null }));
    await expectRejectedMatching(/invalid_report/, () => submitPublic({ ref: "   ", name: "Ada", email: "ada@example.com" }));
    const anonymous = await submitPublic({
      ref: "https://emporobot.com/de/hilfe/",
      category: "child_sexual_abuse",
      name: null,
      email: null,
      hash: "c".repeat(64),
    });
    expect(anonymous.rows[0]?.id).toMatch(/[0-9a-f-]{36}/);
    const saved = await db.query<{ reporter_name: string | null; reporter_email: string | null }>(
      "select reporter_name, reporter_email from content_reports where id = $1",
      [anonymous.rows[0]?.id],
    );
    expect(saved.rows[0]).toEqual({ reporter_name: null, reporter_email: null });

    for (let index = 0; index < 5; index += 1) {
      await submitPublic({ ref: `https://emporobot.com/item-${index}`, hash: "d".repeat(64), email: `person-${index}@example.com` });
    }
    await expectRejectedMatching(/rate_limited/, () =>
      submitPublic({ ref: "https://emporobot.com/item-late", hash: "d".repeat(64), email: "late@example.com" }),
    );
  });
});

test("a dealer listing cannot be released without trader and safety details", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Hanna", "haendler");
    const listing = await insertListing(SELLER, "draft");
    await asRole("authenticated", SELLER);
    await expectRejectedMatching(/trader_details_required/, () =>
      db.query("update listings set status = 'published' where id = $1", [listing]),
    );
    await db.exec("reset role");
    await db.query(
      `update profiles set
         company_name = 'Hanna Handel', legal_form = 'e.K.', street = 'Kai 2',
         postal_code = '50667', city = 'Köln', trader_email = 'hanna@example.com',
         offers_lawful_goods = true
       where id = $1`,
      [SELLER],
    );
    await asRole("authenticated", SELLER);
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("update listings set status = 'published' where id = $1", [listing]),
    );
    await db.exec("reset role");
    await db.query(
      `insert into listing_product_safety (
         listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
         manufacturer_in_eu, eu_responsible_name, eu_responsible_address, eu_responsible_contact,
         product_identifier, safety_warnings
       ) values ($1, 'Fernwerk', '1 Road, Kyoto', 'https://fernwerk.example/contact', false, 'EU Stelle', 'Domstr. 1, Köln', 'eu@example.com', 'Serie 9', 'Nicht ohne Schutzzaun betreiben.')`,
      [listing],
    );
    await asRole("authenticated", SELLER);
    await db.query("update listings set status = 'published' where id = $1", [listing]);
    await db.exec("reset role");
    const status = await db.query<{ status: string }>("select status::text as status from listings where id = $1", [listing]);
    expect(status.rows[0]?.status).toBe("pending_review");
    const notice = await db.query("select legal_name, email, manufacturer_in_eu from get_public_trader_notice($1)", [listing]);
    expect(notice.rows).toEqual([]);
  });
});

test("a published dealer listing keeps its safety details", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Hanna", "haendler");
    await db.exec("reset role");
    await db.query(
      `update profiles set
         company_name = 'Hanna Handel', legal_form = 'e.K.', street = 'Kai 2',
         postal_code = '50667', city = 'Köln', trader_email = 'hanna@example.com',
         offers_lawful_goods = true
       where id = $1`,
      [SELLER],
    );
    const listing = await insertListing(SELLER, "published");
    await db.query(
      `insert into listing_product_safety (
         listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
         manufacturer_in_eu, product_identifier, safety_warnings
       ) values ($1, 'Fernwerk', '1 Road, Kyoto', 'https://fernwerk.example/contact', true, 'Serie 9', 'Nicht ohne Schutzzaun betreiben.')`,
      [listing],
    );
    const bare = await insertListing(SELLER, "published");
    const before = await db.query<{ status: string }>(
      "select status::text as status from listings where id = $1",
      [bare],
    );
    expect(before.rows[0]?.status).toBe("published");

    await asRole("authenticated", SELLER);
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("delete from listing_product_safety where listing_id = $1", [listing]),
    );
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("update listing_product_safety set manufacturer_name = null where listing_id = $1", [listing]),
    );
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("insert into listing_product_safety (listing_id) values ($1)", [bare]),
    );
    await db.query(
      "update listing_product_safety set weee_registration = 'WEEE-BEISPIEL' where listing_id = $1",
      [listing],
    );
    await db.exec("reset role");
    const kept = await db.query<{ status: string; manufacturer_name: string; weee_registration: string }>(
      `select listing.status::text as status, safety.manufacturer_name, safety.weee_registration
       from listings as listing
       join listing_product_safety as safety on safety.listing_id = listing.id
       where listing.id = $1`,
      [listing],
    );
    expect(kept.rows[0]).toMatchObject({ status: "published", manufacturer_name: "Fernwerk", weee_registration: "WEEE-BEISPIEL" });
    expect((await db.query<{ status: string }>("select status::text as status from listings where id = $1", [bare])).rows[0]?.status).toBe("published");
    await db.query("delete from listing_product_safety where listing_id = $1", [listing]);
    expect((await db.query("select 1 from listing_product_safety where listing_id = $1", [listing])).rows).toEqual([]);
    expect((await db.query<{ status: string }>("select status::text as status from listings where id = $1", [listing])).rows[0]?.status).toBe("published");
  });
});

test("null required safety fields stay incomplete and cannot be saved on a published listing", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Hanna", "haendler");
    await db.exec("reset role");
    await db.query(
      `update profiles set
         company_name = 'Hanna Handel', legal_form = 'e.K.', street = 'Kai 2',
         postal_code = '50667', city = 'Köln', trader_email = 'hanna@example.com',
         offers_lawful_goods = true
       where id = $1`,
      [SELLER],
    );
    const listing = await insertListing(SELLER, "published");
    await db.query(
      `insert into listing_product_safety (
         listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
         manufacturer_in_eu, product_identifier, safety_warnings
       ) values ($1, 'Fernwerk', '1 Road, Kyoto', 'Nähwerk Kundendienst, Nebelstadt', true, 'Serie 9', 'Nicht ohne Schutzzaun betreiben.')`,
      [listing],
    );
    const ready = await db.query<{ complete: boolean | null; block: string | null }>(
      `select public.listing_safety_complete($1) as complete,
              public.trader_release_block($1, $2) as block`,
      [listing, SELLER],
    );
    expect(ready.rows[0]?.complete).toBe(true);
    expect(ready.rows[0]?.block).toBeNull();

    await asRole("authenticated", SELLER);
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("update listing_product_safety set manufacturer_contact = null where listing_id = $1", [listing]),
    );
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("update listing_product_safety set product_identifier = null where listing_id = $1", [listing]),
    );

    await db.exec("reset role");
    await db.query("update listing_product_safety set manufacturer_contact = null where listing_id = $1", [listing]);
    const cleared = await db.query<{ complete: boolean | null; block: string | null; status: string }>(
      `select public.listing_safety_complete($1) as complete,
              public.trader_release_block($1, $2) as block,
              (select status::text from listings where id = $1) as status`,
      [listing, SELLER],
    );
    expect(cleared.rows[0]?.complete).toBe(false);
    expect(cleared.rows[0]?.block).toBe("product_safety_required");
    expect(cleared.rows[0]?.status).toBe("published");
  });
});

test("whitespace, tabs and newlines do not count as a required safety value", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Hanna", "haendler");
    await db.exec("reset role");
    await db.query(
      `update profiles set
         company_name = 'Hanna Handel', legal_form = 'e.K.', street = 'Kai 2',
         postal_code = '50667', city = 'Köln', trader_email = 'hanna@example.com',
         offers_lawful_goods = true
       where id = $1`,
      [SELLER],
    );
    const listing = await insertListing(SELLER, "published");
    await db.query(
      `insert into listing_product_safety (
         listing_id, manufacturer_name, manufacturer_address, manufacturer_contact,
         manufacturer_in_eu, product_identifier, safety_warnings
       ) values ($1, 'Fernwerk', '1 Road, Kyoto', 'Nähwerk Kundendienst, Nebelstadt', true, 'Serie 9', 'Nicht ohne Schutzzaun betreiben.')`,
      [listing],
    );
    await asRole("authenticated", SELLER);
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("update listing_product_safety set manufacturer_name = $2 where listing_id = $1", [listing, "\t\n \r"]),
    );
    await expectRejectedMatching(/product_safety_required/, () =>
      db.query("update listing_product_safety set manufacturer_contact = $2 where listing_id = $1", [listing, "\t\t\t"]),
    );
    await expectRejectedMatching(/trader_details_required/, () =>
      db.query("update profiles set street = $2 where id = $1", [SELLER, " \t\r\n"]),
    );
    const kept = await db.query<{ name: string; contact: string; complete: boolean }>(
      `select manufacturer_name as name, manufacturer_contact as contact,
              public.listing_safety_complete($1) as complete
       from listing_product_safety where listing_id = $1`,
      [listing],
    );
    expect(kept.rows[0]).toMatchObject({
      name: "Fernwerk",
      contact: "Nähwerk Kundendienst, Nebelstadt",
      complete: true,
    });
  });
});

test("public notices share a global hourly cap and closed identities age out", async () => {
  await scenario(async () => {
    for (let index = 0; index < 30; index += 1) {
      const hash = `${index.toString(16)}f`.padEnd(64, "a");
      await submitPublic({
        ref: `https://emporobot.com/global-${index}`,
        hash,
        email: `global-${index}@example.com`,
        name: `Person ${index}`,
      });
    }
    await expectRejectedMatching(/rate_limited/, () =>
      submitPublic({
        ref: "https://emporobot.com/global-late",
        hash: "b".repeat(64),
        email: "global-late@example.com",
        name: "Spät",
      }),
    );
  });
});

test("reporter name and email leave six months after a notice is closed", async () => {
  await scenario(async () => {
    const oldReport = await submitPublic({
      ref: "https://emporobot.com/old-case",
      hash: "c".repeat(64),
      email: "old-case@example.com",
      name: "Alt",
    });
    const recent = await submitPublic({
      ref: "https://emporobot.com/recent-case",
      hash: "d".repeat(64),
      email: "recent-case@example.com",
      name: "Neu",
    });
    await db.query(
      "update content_reports set status = 'closed', decided_at = now() - interval '7 months' where id = $1",
      [oldReport.rows[0]?.id],
    );
    await db.query(
      "update content_reports set status = 'closed', decided_at = now() - interval '1 month' where id = $1",
      [recent.rows[0]?.id],
    );
    const removed = await db.query<{ removed: number }>("select public.purge_closed_report_identities() as removed");
    expect(Number(removed.rows[0]?.removed)).toBeGreaterThanOrEqual(1);
    const rows = await db.query<{ id: string; reporter_name: string | null; reporter_email: string | null; statement: string }>(
      "select id, reporter_name, reporter_email, statement from content_reports where id = any($1::uuid[])",
      [[oldReport.rows[0]?.id, recent.rows[0]?.id]],
    );
    const aged = rows.rows.find((row) => row.id === oldReport.rows[0]?.id);
    const fresh = rows.rows.find((row) => row.id === recent.rows[0]?.id);
    expect(aged).toMatchObject({ reporter_name: null, reporter_email: null });
    expect(aged?.statement.length).toBeGreaterThan(0);
    expect(fresh).toMatchObject({ reporter_name: "Neu", reporter_email: "recent-case@example.com" });
    await asRole("anon");
    await expectRejectedMatching(/permission denied|42501/i, () => db.query("select public.purge_closed_report_identities()"));
  });
});

test("admin restriction requires a reason and a legal ground", async () => {
  await scenario(async () => {
    await insertUser(ADMIN, "Admin");
    await insertUser(BUYER, "Bea");
    await insertUser(SELLER, "Ada");
    await db.query("insert into user_roles (user_id, role) values ($1, 'admin')", [ADMIN]);
    const listing = await insertListing(SELLER, "published");
    await asRole("authenticated", BUYER);
    await db.query(
      `select public.submit_content_report($1, 'Hinweis', 'Der Artikel wirkt unzutreffend.', 'Bea', 'bea@example.com', true, false)`,
      [listing],
    );
    await db.exec("reset role");
    const review = await db.query<{ id: string }>(
      "select id from listing_reviews where listing_id = $1 and reason = 'reported'",
      [listing],
    );
    await asRole("authenticated", ADMIN, "aal2");
    await expectRejectedMatching(/reason required/, () =>
      db.query("select public.admin_decide_listing($1, 'rejected', '  ', 'AGB 12', 'hidden')", [review.rows[0]?.id]),
    );
    await expectRejectedMatching(/legal basis required/, () =>
      db.query("select public.admin_decide_listing($1, 'rejected', 'Fotos fremd', '  ', 'removed')", [review.rows[0]?.id]),
    );
    await db.query("select public.admin_decide_listing($1, 'rejected', 'Fotos fremd', 'AGB Abschnitt 12', 'removed')", [
      review.rows[0]?.id,
    ]);
    await expectRejectedMatching(/legal basis required/, () =>
      db.query("select public.admin_set_account_state($1, 'restricted', 'wiederholt', '')", [BUYER]),
    );
    await db.query("select public.admin_set_account_state($1, 'suspended', 'wiederholt', 'AGB Abschnitt 16', true)", [BUYER]);
    await db.exec("reset role");
    const hidden = await db.query<{ status: string; removed_at: string | null }>(
      "select status::text as status, removed_at::text as removed_at from listings where id = $1",
      [listing],
    );
    expect(hidden.rows[0]?.status).toBe("hidden");
    expect(hidden.rows[0]?.removed_at).toBeTruthy();
    const notices = await db.query<{ measure: string; legal_basis: string }>(
      "select measure, legal_basis from moderation_notices order by created_at",
    );
    expect(notices.rows.map((row) => row.measure)).toEqual(["listing_removed", "account_suspended"]);
    expect(notices.rows.every((row) => row.legal_basis.includes("AGB"))).toBe(true);
  });
});
