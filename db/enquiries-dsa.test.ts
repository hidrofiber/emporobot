import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

const SELLER = "11111111-1111-4111-8111-111111111111";
const BUYER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const ADMIN = "44444444-4444-4444-8444-444444444444";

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

async function insertUser(id: string, name: string, role: "user" | "admin" = "user") {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${name.toLowerCase()}@example.com`]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, 'privat', 'DE', 'de', 'EUR', $3)
     on conflict (id) do update set display_name = excluded.display_name, role = excluded.role`,
    [id, name, role],
  );
}

async function insertListing(sellerId: string, status: string, title = "Cobot") {
  const listing = await db.query<{ id: string }>(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city,
      shipping_options, status
    ) values (
      $1, $2, 'good_used', $3, 'Sechs Achsen, betriebsbereit.', 'used',
      250000, 'EUR', 'DE', 'Bonn', '[]'::jsonb, $4
    ) returning id`,
    [sellerId, categoryId, title, status],
  );
  return listing.rows[0]?.id ?? "";
}

function insertRequest(listingId: string, buyerId: string, message = "Ist der Roboter noch da?") {
  return db.query<{ id: string }>(
    `insert into purchase_requests (listing_id, buyer_id, buyer_name, buyer_email, message)
     values ($1, $2, 'Bea', 'bea@example.com', $3)
     returning id`,
    [listingId, buyerId, message],
  );
}

test("purchase requests stay with the parties, block abuse, and hide the seller email", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await insertUser(BUYER, "Bea");
    await insertUser(OTHER, "Cem");
    await insertUser(ADMIN, "Admin", "admin");
    await db.query("update auth.users set email = 'seller-secret@example.com' where id = $1", [SELLER]);
    const published = await insertListing(SELLER, "published");
    const own = await insertListing(BUYER, "published", "Eigenes");
    const blocked = new Map<string, string>();
    for (const status of ["draft", "pending_review", "paused", "sold", "hidden"]) {
      blocked.set(status, await insertListing(SELLER, status, status));
    }

    await asRole("anon");
    await expectRejectedMatching(/permission denied|42501|policy/i, () => db.query("select id from purchase_requests"));
    await expectRejectedMatching(/permission denied|42501|policy/i, () => insertRequest(published, BUYER));

    await asRole("authenticated", BUYER);
    await expectRejectedMatching(/own_listing/, () => insertRequest(own, BUYER));

    for (const status of blocked.keys()) {
      await expectRejectedMatching(/not_published/, () => insertRequest(blocked.get(status) ?? "", BUYER));
    }

    await db.exec("reset role");
    await db.query("insert into account_states (user_id, status) values ($1, 'suspended')", [SELLER]);
    await asRole("authenticated", BUYER);
    await expectRejectedMatching(/seller_blocked/, () => insertRequest(published, BUYER));
    await db.exec("reset role");
    await db.query("update account_states set status = 'active' where user_id = $1", [SELLER]);
    await db.query("insert into account_states (user_id, status) values ($1, 'restricted')", [BUYER]);
    await asRole("authenticated", BUYER);
    await expectRejectedMatching(/account_blocked/, () => insertRequest(published, BUYER));
    await db.exec("reset role");
    await db.query("update account_states set status = 'active' where user_id = $1", [BUYER]);

    await asRole("authenticated", BUYER);
    await expectRejectedMatching(/buyer_mismatch/, () => insertRequest(published, OTHER));
    const created = await insertRequest(published, BUYER);
    const requestId = created.rows[0]?.id ?? "";
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);

    const stored = await db.query<{ status: string; buyer_email: string }>(
      "select status::text as status, buyer_email from purchase_requests where id = $1",
      [requestId],
    );
    expect(stored.rows[0]).toEqual({ status: "open", buyer_email: "bea@example.com" });

    const inbox = await db.query<Record<string, unknown>>("select * from public.purchase_request_inbox()");
    expect(inbox.rows).toHaveLength(1);
    expect(inbox.rows[0]?.direction).toBe("outgoing");
    expect(JSON.stringify(inbox.rows[0])).not.toContain("seller-secret@example.com");
    expect(Object.keys(inbox.rows[0] ?? {})).not.toContain("seller_email");

    await asRole("authenticated", SELLER);
    const incoming = await db.query<{ direction: string; buyer_email: string }>(
      "select direction, buyer_email from public.purchase_request_inbox()",
    );
    expect(incoming.rows).toEqual([{ direction: "incoming", buyer_email: "bea@example.com" }]);
    expect(JSON.stringify(incoming.rows)).not.toContain("seller-secret@example.com");
    const replied = await db.query("update purchase_requests set status = 'replied' where id = $1", [requestId]);
    expect(replied.rowCount).toBe(1);
    await expectRejectedMatching(/immutable|permission denied/i, () =>
      db.query("update purchase_requests set message = 'fremd' where id = $1", [requestId]),
    );
    await expectRejectedMatching(/status|check|policy/i, () =>
      db.query("update purchase_requests set status = 'accepted' where id = $1", [requestId]),
    );

    await asRole("authenticated", BUYER);
    const seen = await db.query<{ status: string }>("select status from public.purchase_request_inbox()");
    expect(seen.rows[0]?.status).toBe("replied");
    const buyerUpdate = await db.query("update purchase_requests set status = 'closed' where id = $1", [requestId]);
    expect(buyerUpdate.rowCount).toBe(0);

    await asRole("authenticated", OTHER);
    expect((await db.query("select id from purchase_requests")).rows).toEqual([]);
    expect((await db.query("select id from public.purchase_request_inbox()")).rows).toEqual([]);

    await asRole("anon");
    await expectRejectedMatching(/permission denied|42501/i, () => db.query("select id from purchase_requests"));
  });
});

test("a buyer cannot spam purchase requests", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await insertUser(BUYER, "Bea");
    const first = await insertListing(SELLER, "published", "Erster");
    await asRole("authenticated", BUYER);
    await insertRequest(first, BUYER, "Erste Anfrage");
    await expectRejectedMatching(/rate_limited/, () => insertRequest(first, BUYER, "Zweite Anfrage"));

    await db.exec("reset role");
    await db.query("update purchase_requests set created_at = now() - interval '11 minutes'");
    await asRole("authenticated", BUYER);
    const again = await insertRequest(first, BUYER, "Nach dem Fenster");
    expect(again.rows[0]?.id).toBeTruthy();

    await db.exec("reset role");
    await db.query("delete from purchase_requests");
    const listings: string[] = [];
    for (let index = 0; index < 11; index += 1) {
      listings.push(await insertListing(SELLER, "published", `Roboter ${index}`));
    }
    await asRole("authenticated", BUYER);
    for (let index = 0; index < 10; index += 1) {
      await insertRequest(listings[index] ?? "", BUYER, `Anfrage ${index}`);
    }
    await expectRejectedMatching(/rate_limited/, () => insertRequest(listings[10] ?? "", BUYER, "Zu viele"));

    await db.exec("reset role");
    await db.query("update purchase_requests set created_at = now() - interval '2 hours'");
    await asRole("authenticated", BUYER);
    const later = await insertRequest(listings[10] ?? "", BUYER, "Nach einer Stunde");
    expect(later.rows[0]?.id).toBeTruthy();
  });
});

test("only the seller changes enquiry status and anon cannot read the inbox", async () => {
  const privileges = await db.query<{ message: boolean; status: boolean; anon_inbox: boolean }>(
    `select
       has_column_privilege('authenticated', 'public.purchase_requests', 'message', 'UPDATE') as message,
       has_column_privilege('authenticated', 'public.purchase_requests', 'status', 'UPDATE') as status,
       has_function_privilege('anon', 'public.purchase_request_inbox()', 'execute') as anon_inbox`,
  );
  expect(privileges.rows[0]).toEqual({ message: false, status: true, anon_inbox: false });
});

test("a listing report lands in the admin queue with a reference", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await insertUser(BUYER, "Bea");
    const listing = await insertListing(SELLER, "published", "Gemeldet");

    await asRole("anon");
    await expectRejectedMatching(/permission denied|sign-in|42501/i, () =>
      db.query(
        `select public.submit_content_report($1, 'Produktfälschung oder Betrug', 'Der Artikel wirkt gefälscht.', 'Bea', 'bea@example.com', true, false)`,
        [listing],
      ),
    );

    await asRole("authenticated", BUYER);
    const report = await db.query<{ id: string }>(
      `select public.submit_content_report($1, 'Produktfälschung oder Betrug', 'Der Artikel wirkt gefälscht und die Fotos stammen von woanders.', 'Bea', 'bea@example.com', true, false) as id`,
      [listing],
    );
    const reportId = report.rows[0]?.id ?? "";
    expect(reportId).toMatch(/^[0-9a-f-]{36}$/);

    await db.exec("reset role");
    const stored = await db.query<{ listing_id: string; subject: string; status: string }>(
      "select listing_id, subject, status from content_reports where id = $1",
      [reportId],
    );
    expect(stored.rows[0]).toEqual({
      listing_id: listing,
      subject: "Produktfälschung oder Betrug",
      status: "open",
    });
    const queue = await db.query<{ reason: string; report_id: string; status: string }>(
      "select reason, report_id, status from listing_reviews where listing_id = $1",
      [listing],
    );
    expect(queue.rows).toEqual([{ reason: "reported", report_id: reportId, status: "open" }]);
    const still = await db.query<{ status: string }>("select status::text as status from listings where id = $1", [listing]);
    expect(still.rows[0]?.status).toBe("published");
  });
});
