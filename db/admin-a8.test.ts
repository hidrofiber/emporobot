import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const OWNER = "88888888-8888-4888-8888-888888888888";
const ADMIN = "99999999-9999-4999-8999-999999999999";
const PLAIN = "77777777-7777-4777-8777-777777777777";
const SELLER = "55555555-5555-4555-8555-555555555555";
const DEALER = "44444444-4444-4444-8444-444444444444";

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

async function insertUser(
  id: string,
  name: string,
  sellerType: "privat" | "haendler" = "privat",
  createdAt = "now()",
) {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role, created_at)
     values ($1, $2, $3, 'DE', 'de', 'EUR', 'user', ${createdAt})
     on conflict (id) do update set
       display_name = excluded.display_name,
       seller_type = excluded.seller_type,
       country = excluded.country,
       locale = excluded.locale,
       display_currency = excluded.display_currency,
       role = excluded.role,
       created_at = excluded.created_at`,
    [id, name, sellerType],
  );
}

async function grantRole(userId: string, role: string) {
  await db.query("insert into user_roles (user_id, role) values ($1, $2)", [userId, role]);
}

async function insertListing(sellerId: string, status = "draft", title = "Cobot") {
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
  return listing.rows[0].id;
}

async function auditActions(targetId: string) {
  const rows = await db.query<{ action: string }>(
    "select action from admin_audit_log where target_id = $1 order by at, action",
    [targetId],
  );
  return rows.rows.map((row) => row.action);
}

test("the migration names nobody and stores no secret", async () => {
  const text = await readFile(repoPath("supabase/migrations/20261201120000_admin_a8.sql"), "utf8");
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  expect(text.toLowerCase()).not.toMatch(/password|api_key|service_role_key|sb_secret|@emporobot\./);
  expect(text).toContain("public.is_admin()");
  expect(text).toContain("public.record_admin_audit");
});

test("waitlist delete is audited and refused without aal2", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await grantRole(OWNER, "owner");
    const inserted = await db.query<{ id: string }>(
      "insert into waitlist (email, locale, status, source, consent_at) values ('ada@example.com', 'de', 'pending', 'site', now()) returning id",
    );
    const id = inserted.rows[0].id;

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejectedMatching(/admin required/, () =>
      db.query("select public.admin_delete_waitlist($1, 'weg')", [id]),
    );
    await asRole("authenticated", OWNER, "aal1");
    await expectRejectedMatching(/admin required/, () =>
      db.query("select public.admin_delete_waitlist($1, 'weg')", [id]),
    );
    await asRole("authenticated", OWNER, "aal2");
    await expectRejectedMatching(/reason required/, () =>
      db.query("select public.admin_delete_waitlist($1, '   ')", [id]),
    );
    await db.query("select public.admin_delete_waitlist($1, 'auskunft')", [id]);

    await db.exec("reset role");
    expect((await db.query("select id from waitlist where id = $1", [id])).rows).toEqual([]);
    expect(await auditActions(id)).toEqual(["waitlist.delete"]);
    const view = await db.query("select id from waitlist_signups");
    expect(view.rows).toEqual([]);
  });
});

test("the signup view shows doi state and hides token hashes", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");
    await db.query(
      `insert into waitlist (
         email, locale, status, source, consent_at, confirmed_at, confirm_token_hash, confirm_token_expires_at
       ) values
         ('ada@example.com', 'de', 'confirmed', 'site', now() - interval '2 days', now() - interval '1 day', null, null),
         ('bea@example.com', 'en', 'pending', 'site', now(), null, repeat('ab', 32), now() + interval '1 day'),
         ('cy@example.com', 'de', 'pending', 'site', now() - interval '3 days', null, repeat('cd', 32), now() - interval '1 hour')`,
    );

    await asRole("authenticated", OWNER, "aal2");
    const rows = await db.query<{ email: string; doi_state: string; source: string }>(
      "select email, doi_state, source from waitlist_signups order by email",
    );
    expect(rows.rows).toEqual([
      { email: "ada@example.com", doi_state: "confirmed", source: "site" },
      { email: "bea@example.com", doi_state: "pending", source: "site" },
      { email: "cy@example.com", doi_state: "expired", source: "site" },
    ]);
    const columns = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'waitlist_signups'`,
    );
    const names = columns.rows.map((row) => row.column_name);
    expect(names).not.toContain("confirm_token_hash");
    expect(names).not.toContain("unsubscribe_token_hash");

    await asRole("anon");
    await expectRejected(() => db.query("select email from waitlist_signups"));
  });
});

test("a dealer or new account publish waits for review, an admin decision is audited", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(DEALER, "Dealer", "haendler");
    await insertUser(SELLER, "Seller", "privat", "now() - interval '40 days'");
    await insertUser(PLAIN, "Plain", "privat", "now() - interval '40 days'");
    await grantRole(OWNER, "owner");

    const dealerListing = await insertListing(DEALER, "draft", "Haendler");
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
      [dealerListing],
    );
    const veteran = await insertListing(SELLER, "published", "Bestand");
    const again = await insertListing(SELLER, "draft", "Weiteres");
    const first = await insertListing(PLAIN, "draft", "Erstes");

    await asRole("authenticated", DEALER);
    await db.query("update listings set status = 'published' where id = $1", [dealerListing]);
    await asRole("authenticated", SELLER);
    await db.query("update listings set status = 'published' where id = $1", [again]);
    await asRole("authenticated", PLAIN);
    await db.query("update listings set status = 'published' where id = $1", [first]);

    await db.exec("reset role");
    const held = await db.query<{ id: string; status: string }>(
      "select id, status::text as status from listings where id = any($1::uuid[])",
      [[dealerListing, first, again, veteran]],
    );
    expect(held.rows).toEqual(
      expect.arrayContaining([
        { id: veteran, status: "published" },
        { id: again, status: "published" },
        { id: first, status: "pending_review" },
        { id: dealerListing, status: "pending_review" },
      ]),
    );

    await asRole("authenticated", OWNER, "aal2");
    const queue = await db.query<{ listing_id: string; reason: string; id: string }>(
      "select id, listing_id, reason from listing_reviews where status = 'open' order by reason",
    );
    expect(queue.rows.map((row) => row.reason)).toEqual(["merchant", "new_customer"]);

    const merchant = queue.rows.find((row) => row.reason === "merchant");
    const newbie = queue.rows.find((row) => row.reason === "new_customer");
    if (!merchant || !newbie) throw new Error("queue missing");

    await expectRejectedMatching(/reason required/, () =>
      db.query("select public.admin_decide_listing($1, 'rejected', '  ')", [merchant.id]),
    );
    await db.query("select public.admin_decide_listing($1, 'approved', '')", [merchant.id]);
    await db.query("select public.admin_decide_listing($1, 'rejected', 'unvollstaendig', 'AGB Abschnitt 12', 'rejected')", [newbie.id]);

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejectedMatching(/admin required/, () =>
      db.query("select public.admin_decide_listing($1, 'approved', 'nein')", [merchant.id]),
    );

    await db.exec("reset role");
    const after = await db.query<{ id: string; status: string }>(
      "select id, status::text as status from listings where id = any($1::uuid[])",
      [[dealerListing, first]],
    );
    expect(after.rows).toEqual(
      expect.arrayContaining([
        { id: dealerListing, status: "published" },
        { id: first, status: "hidden" },
      ]),
    );
    expect(await auditActions(merchant.id)).toEqual(["listing.approve"]);
    expect(await auditActions(newbie.id)).toEqual(["listing.reject"]);
  });
});

test("a report opens a queue row without unpublishing, and the decision is audited", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(SELLER, "Seller", "privat", "now() - interval '40 days'");
    await grantRole(OWNER, "owner");
    const listing = await insertListing(SELLER, "published", "Online");
    await db.query(
      "insert into listings (seller_id, category_id, condition_code, title, description, offer_type, price_amount_minor, price_currency, location_country, location_city, shipping_options, status) select seller_id, category_id, condition_code, 'Zweites', description, offer_type, price_amount_minor, price_currency, location_country, location_city, shipping_options, 'published' from listings where id = $1",
      [listing],
    );

    await asRole("anon");
    await expectRejected(() =>
      db.query(
        `select public.submit_content_report($1, 'Hinweis', 'Text lang genug', 'Ada', 'ada@example.com', true, false)`,
        [listing],
      ),
    );

    await asRole("authenticated", SELLER, "aal1");
    const report = await db.query<{ id: string }>(
      `select public.submit_content_report($1, 'Hinweis', 'Der Zustand wirkt unzutreffend.', 'Ada', 'ada@example.com', true, true) as id`,
      [listing],
    );
    const reportId = report.rows[0].id;

    await db.exec("reset role");
    const still = await db.query<{ status: string }>("select status::text as status from listings where id = $1", [listing]);
    expect(still.rows[0]?.status).toBe("published");
    const review = await db.query<{ reason: string; id: string }>(
      "select id, reason from listing_reviews where listing_id = $1 and status = 'open'",
      [listing],
    );
    expect(review.rows).toEqual([{ id: review.rows[0]?.id, reason: "reported" }]);

    await asRole("authenticated", OWNER, "aal1");
    await expectRejectedMatching(/admin required/, () =>
      db.query("select public.admin_decide_report($1, 'closed', 'kein verstoß')", [reportId]),
    );
    await asRole("authenticated", OWNER, "aal2");
    await db.query("select public.admin_decide_report($1, 'review', 'wird geprueft')", [reportId]);
    await db.query("select public.admin_decide_report($1, 'closed', 'kein verstoß erkennbar', 'AGB Abschnitt 15')", [reportId]);

    await db.exec("reset role");
    const stored = await db.query<{ status: string }>("select status from content_reports where id = $1", [reportId]);
    expect(stored.rows[0]?.status).toBe("closed");
    expect(await auditActions(reportId)).toEqual(expect.arrayContaining(["report.review", "report.close"]));
    expect(await auditActions(reportId)).toHaveLength(2);

    await asRole("authenticated", PLAIN, "aal2");
    expect((await db.query("select id from content_reports")).rows).toEqual([]);
  });
});

test("account actions reject self-lockout and missing aal2, and write the audit log", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(ADMIN, "Admin");
    await insertUser(PLAIN, "Plain");
    await grantRole(OWNER, "owner");
    await grantRole(ADMIN, "admin");

    await asRole("authenticated", ADMIN, "aal2");
    await expectRejectedMatching(/last_owner/, () =>
      db.query("select public.admin_set_account_state($1, 'suspended', 'sperre')", [OWNER]),
    );
    await expectRejectedMatching(/last_owner/, () =>
      db.query("select public.admin_set_account_state($1, 'restricted', 'einschraenken')", [OWNER]),
    );
    await expectRejectedMatching(/self_lockout/, () =>
      db.query("select public.admin_set_user_role($1, 'admin', false, 'selbst')", [ADMIN]),
    );

    await asRole("authenticated", OWNER, "aal2");
    await expectRejectedMatching(/self_lockout/, () =>
      db.query("select public.admin_set_account_state($1, 'suspended', 'selbst')", [OWNER]),
    );
    await expectRejectedMatching(/last_owner/, () =>
      db.query("select public.admin_set_user_role($1, 'owner', false, 'weg')", [OWNER]),
    );
    await db.query("select public.admin_set_user_role($1, 'owner', true, 'zweite person')", [ADMIN]);
    await expectRejectedMatching(/self_lockout/, () =>
      db.query("select public.admin_request_confirmation('profile.delete', $1, 'loeschen')", [OWNER]),
    );
    await db.query("select public.admin_set_account_state($1, 'suspended', 'missbrauch', 'AGB Abschnitt 16')", [PLAIN]);
    await db.query("select public.admin_set_merchant_verification($1, true, 'unterlagen')", [PLAIN]);
    await db.query("select public.admin_set_user_role($1, 'moderator', true, 'team')", [PLAIN]);

    await asRole("authenticated", ADMIN, "aal2");
    await expectRejectedMatching(/self_lockout/, () =>
      db.query("select public.admin_set_user_role($1, 'owner', false, 'selbst')", [ADMIN]),
    );
    await db.query("select public.admin_set_user_role($1, 'moderator', false, 'zurueck')", [PLAIN]);
    await asRole("authenticated", ADMIN, "aal1");
    await expectRejectedMatching(/admin required/, () =>
      db.query("select public.admin_set_account_state($1, 'active', 'zurueck')", [PLAIN]),
    );

    await db.exec("reset role");
    const state = await db.query<{ status: string; verified: string | null; seller_type: string }>(
      `select account_states.status, account_states.merchant_verified_at::text as verified, profiles.seller_type::text as seller_type
       from account_states join profiles on profiles.id = account_states.user_id
       where user_id = $1`,
      [PLAIN],
    );
    expect(state.rows[0]?.status).toBe("suspended");
    expect(state.rows[0]?.seller_type).toBe("haendler");
    expect(state.rows[0]?.verified).toBeTruthy();
    const roles = await db.query<{ role: string }>(
      "select role from user_roles where user_id = $1 order by role",
      [PLAIN],
    );
    expect(roles.rows.map((row) => row.role)).toEqual([]);
    expect(await auditActions(PLAIN)).toEqual(
      expect.arrayContaining([
        "account.suspend",
        "account.verify_merchant",
        "account.role_grant",
        "account.role_revoke",
      ]),
    );
  });
});

test("csv export and profile export wait 24 hours, then confirm writes the audit log", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await grantRole(OWNER, "owner");

    await asRole("authenticated", OWNER, "aal2");
    const requested = await db.query<{ result: { id: string; action: string } }>(
      "select public.admin_request_confirmation('waitlist.export', null, 'auskunft') as result",
    );
    const id = requested.rows[0].result.id;
    await expectRejectedMatching(/too early/, () => db.query("select public.admin_confirm_action($1)", [id]));

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejectedMatching(/admin required/, () =>
      db.query("select public.admin_request_confirmation('waitlist.export', null, 'nein')"),
    );

    await db.exec("reset role");
    await db.query("update admin_pending_actions set confirm_after = now() - interval '1 minute' where id = $1", [id]);
    await asRole("authenticated", OWNER, "aal2");
    const confirmed = await db.query<{ result: { confirmed: boolean; action: string } }>(
      "select public.admin_confirm_action($1) as result",
      [id],
    );
    expect(confirmed.rows[0].result).toMatchObject({ confirmed: true, action: "waitlist.export" });

    const profile = await db.query<{ result: { id: string } }>(
      "select public.admin_request_confirmation('profile.export', $1, 'auskunft') as result",
      [PLAIN],
    );
    await db.query("select public.admin_withdraw_confirmation($1)", [profile.rows[0].result.id]);

    await db.exec("reset role");
    expect(await auditActions("list")).toEqual(
      expect.arrayContaining(["waitlist.export.request", "waitlist.export.confirm"]),
    );
    expect(await auditActions(PLAIN)).toEqual(
      expect.arrayContaining(["profile.export.request", "profile.export.withdraw"]),
    );
    const pending = await db.query<{ status: string }>(
      "select status from admin_pending_actions order by action, status",
    );
    expect(pending.rows.map((row) => row.status).sort()).toEqual(["confirmed", "withdrawn"]);
  });
});

test("anon cannot call the admin functions", async () => {
  await scenario(async () => {
    await asRole("anon");
    await expectRejected(() => db.query("select public.admin_delete_waitlist(gen_random_uuid(), 'x')"));
    await expectRejected(() => db.query("select count(*) from account_states"));
  });
});
