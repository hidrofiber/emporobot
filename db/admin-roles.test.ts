import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const SELLER = "55555555-5555-4555-8555-555555555555";
const BUYER = "66666666-6666-4666-8666-666666666666";
const PLAIN = "77777777-7777-4777-8777-777777777777";
const OWNER = "88888888-8888-4888-8888-888888888888";
const ROLE_ADMIN = "99999999-9999-4999-8999-999999999999";
const LEGACY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MODERATOR = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const CATALOG = ["admin", "analyst", "merchant_ops", "moderator", "owner", "support"];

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

async function insertUser(id: string, name: string, role: "user" | "admin" = "user") {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, 'privat', 'DE', 'de', 'EUR', $3)
     on conflict (id) do update set
       display_name = excluded.display_name,
       seller_type = excluded.seller_type,
       country = excluded.country,
       locale = excluded.locale,
       display_currency = excluded.display_currency,
       role = excluded.role`,
    [id, name, role],
  );
}

async function grantRole(userId: string, role: string, grantedBy?: string) {
  await db.query("insert into user_roles (user_id, role, granted_by) values ($1, $2, $3)", [
    userId,
    role,
    grantedBy ?? null,
  ]);
}

async function insertListing(sellerId: string, status = "draft") {
  const listing = await db.query<{ id: string }>(
    `insert into listings (
      seller_id, category_id, condition_code, title, description, offer_type,
      price_amount_minor, price_currency, location_country, location_city,
      shipping_options, status
    ) values (
      $1, $2, 'good_used', 'Cobot', 'Sechs Achsen, betriebsbereit.', 'used',
      250000, 'EUR', 'DE', 'Bonn', '[]'::jsonb, $3
    ) returning id`,
    [sellerId, categoryId, status],
  );
  return listing.rows[0].id;
}

async function isAdmin() {
  const row = await db.query<{ value: boolean }>("select public.is_admin() as value");
  return row.rows[0]?.value;
}

async function hasRole(role: string) {
  const row = await db.query<{ value: boolean }>("select public.has_role($1) as value", [role]);
  return row.rows[0]?.value;
}

test("the migration seeds the catalog and assigns nobody", async () => {
  const text = await readFile(repoPath("supabase/migrations/20261130212238_admin_roles.sql"), "utf8");
  const executable = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--.*$/gm, "");
  expect(executable).not.toMatch(/insert\s+into\s+(public\.)?user_roles/i);
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);

  const roles = await db.query<{ role: string }>("select role from app_roles order by role");
  expect(roles.rows.map((row) => row.role)).toEqual(CATALOG);
  const assigned = await db.query<{ count: string }>("select count(*)::text as count from user_roles");
  expect(assigned.rows[0]?.count).toBe("0");
});

test("anon sees no role tables and is not admin", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");

    await asRole("anon");
    await expectRejected(() => db.query("select role from app_roles"));
    await expectRejected(() => db.query("select user_id from user_roles"));
    expect(await isAdmin()).toBe(false);
    expect(await hasRole("owner")).toBe(false);
  });
});

test("authenticated without a role is not admin at any assurance level", async () => {
  await scenario(async () => {
    await insertUser(PLAIN, "Plain");
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");

    for (const aal of [undefined, "aal1", "aal2"] as const) {
      await asRole("authenticated", PLAIN, aal);
      expect(await isAdmin()).toBe(false);
      expect(await hasRole("owner")).toBe(false);
      expect(await hasRole("admin")).toBe(false);
    }

    await asRole("authenticated", PLAIN, "aal2");
    const catalog = await db.query<{ role: string }>("select role from app_roles order by role");
    expect(catalog.rows.map((row) => row.role)).toEqual(CATALOG);
    const assignments = await db.query("select user_id from user_roles");
    expect(assignments.rows).toEqual([]);
  });
});

test("a user reads only their own role rows unless they are admin at aal2", async () => {
  await scenario(async () => {
    await insertUser(PLAIN, "Plain");
    await insertUser(OWNER, "Owner");
    await insertUser(MODERATOR, "Mod");
    await grantRole(PLAIN, "support");
    await grantRole(OWNER, "owner", OWNER);
    await grantRole(MODERATOR, "moderator");

    await asRole("authenticated", PLAIN, "aal2");
    const own = await db.query<{ role: string }>("select role from user_roles order by role");
    expect(own.rows.map((row) => row.role)).toEqual(["support"]);
    expect(await hasRole("support")).toBe(true);
    expect(await isAdmin()).toBe(false);

    await asRole("authenticated", MODERATOR, "aal2");
    expect(await hasRole("moderator")).toBe(true);
    expect(await isAdmin()).toBe(false);
    const moderatorRows = await db.query<{ role: string }>("select role from user_roles order by role");
    expect(moderatorRows.rows.map((row) => row.role)).toEqual(["moderator"]);

    await asRole("authenticated", OWNER, "aal1");
    expect(await hasRole("owner")).toBe(false);
    expect(await isAdmin()).toBe(false);
    const ownAtAal1 = await db.query<{ role: string }>("select role from user_roles order by role");
    expect(ownAtAal1.rows.map((row) => row.role)).toEqual(["owner"]);

    await asRole("authenticated", OWNER, "aal2");
    expect(await isAdmin()).toBe(true);
    const all = await db.query<{ role: string }>("select role from user_roles order by role");
    expect(all.rows.map((row) => row.role)).toEqual(["moderator", "owner", "support"]);
  });
});

test("has_role is false without aal2, the own user_roles row stays readable at aal1", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(MODERATOR, "Mod");
    await grantRole(OWNER, "owner");
    await grantRole(MODERATOR, "moderator");

    for (const [userId, role] of [
      [OWNER, "owner"],
      [MODERATOR, "moderator"],
    ] as const) {
      await asRole("authenticated", userId);
      expect(await hasRole(role)).toBe(false);

      await asRole("authenticated", userId, "aal1");
      expect(await hasRole(role)).toBe(false);
      const own = await db.query<{ role: string }>("select role from user_roles order by role");
      expect(own.rows.map((row) => row.role)).toEqual([role]);

      await asRole("authenticated", userId, "aal2");
      expect(await hasRole(role)).toBe(true);
    }
  });
});

test("owner and admin roles require aal2, a legacy profile admin does too", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(ROLE_ADMIN, "RoleAdmin");
    await insertUser(LEGACY, "Legacy", "admin");
    await grantRole(OWNER, "owner");
    await grantRole(ROLE_ADMIN, "admin");

    await asRole("authenticated", OWNER, "aal1");
    expect(await isAdmin()).toBe(false);
    await asRole("authenticated", OWNER, "aal2");
    expect(await isAdmin()).toBe(true);

    await asRole("authenticated", ROLE_ADMIN, "aal1");
    expect(await isAdmin()).toBe(false);
    await asRole("authenticated", ROLE_ADMIN, "aal2");
    expect(await isAdmin()).toBe(true);

    await asRole("authenticated", LEGACY, "aal1");
    expect(await isAdmin()).toBe(false);
    expect(await hasRole("admin")).toBe(false);
    await asRole("authenticated", LEGACY, "aal2");
    expect(await isAdmin()).toBe(true);

    await asRole("authenticated", OWNER);
    expect(await isAdmin()).toBe(false);
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [OWNER]);
    await db.query(
      "select set_config('request.jwt.claims', $1, true)",
      [JSON.stringify({ sub: OWNER, aal: "AAL2" })],
    );
    await db.exec("set local role authenticated");
    expect(await isAdmin()).toBe(false);
  });
});

test("claims carry sub and aal when the separate sub setting is empty", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");

    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', true)");
    await db.query(
      "select set_config('request.jwt.claims', $1, true)",
      [JSON.stringify({ sub: OWNER, aal: "aal2" })],
    );
    await db.exec("set local role authenticated");
    const session = await db.query<{ uid: string; admin: boolean }>(
      "select auth.uid()::text as uid, public.is_admin() as admin",
    );
    expect(session.rows[0]).toEqual({ uid: OWNER, admin: true });

    await db.query(
      "select set_config('request.jwt.claims', $1, true)",
      [JSON.stringify({ sub: OWNER, role: "service_role" })],
    );
    const missingAal = await db.query<{ admin: boolean; claim: string | null }>(
      "select public.is_admin() as admin, auth.jwt()->>'role' as claim",
    );
    expect(missingAal.rows[0]).toEqual({ admin: false, claim: "service_role" });
  });
});

test("clients cannot write role tables, service_role can", async () => {
  await scenario(async () => {
    await insertUser(PLAIN, "Plain");
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");

    await asRole("authenticated", OWNER, "aal2");
    expect(await isAdmin()).toBe(true);
    await expectRejected(() =>
      db.query("insert into user_roles (user_id, role) values ($1, 'admin')", [OWNER]),
    );
    await expectRejected(() =>
      db.query("update user_roles set granted_by = $1 where user_id = $2", [OWNER, OWNER]),
    );
    await expectRejected(() => db.query("delete from user_roles where user_id = $1", [OWNER]));
    await expectRejected(() =>
      db.query("insert into app_roles (role, description) values ('auditor', 'nein')"),
    );
    await expectRejected(() => db.query("update app_roles set description = 'nein' where role = 'owner'"));
    await expectRejected(() => db.query("delete from app_roles where role = 'analyst'"));

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejected(() =>
      db.query("insert into user_roles (user_id, role) values ($1, 'owner')", [PLAIN]),
    );

    await db.exec("reset role");
    await db.exec("set local role service_role");
    await db.query("insert into user_roles (user_id, role) values ($1, 'support')", [PLAIN]);
    await db.exec("reset role");
    const stored = await db.query<{ role: string }>(
      "select role from user_roles where user_id = $1",
      [PLAIN],
    );
    expect(stored.rows.map((row) => row.role)).toEqual(["support"]);
  });
});

test("role rows follow the catalog and disappear with the user", async () => {
  await scenario(async () => {
    await insertUser(PLAIN, "Plain");
    await grantRole(PLAIN, "analyst");
    await expectRejected(() => grantRole(PLAIN, "analyst"));
    await expectRejected(() => grantRole(PLAIN, "auditor"));

    await db.query("delete from auth.users where id = $1", [PLAIN]);
    const left = await db.query("select user_id from user_roles");
    expect(left.rows).toEqual([]);
    const profile = await db.query("select id from profiles where id = $1", [PLAIN]);
    expect(profile.rows).toEqual([]);
  });
});

test("foreign drafts and purchase requests follow aal for owner and legacy admin", async () => {
  await scenario(async () => {
    await insertUser(SELLER, "Ada");
    await insertUser(BUYER, "Bea");
    await insertUser(OWNER, "Owner");
    await insertUser(LEGACY, "Legacy", "admin");
    await insertUser(MODERATOR, "Mod");
    await grantRole(OWNER, "owner");
    await grantRole(MODERATOR, "moderator");
    const draftId = await insertListing(SELLER, "draft");
    const otherDraftId = await insertListing(SELLER, "draft");
    const publishedId = await insertListing(SELLER, "published");

    await asRole("authenticated", BUYER);
    const request = await db.query<{ id: string }>(
      `insert into purchase_requests (listing_id, buyer_id, buyer_name, buyer_email, delivery_country)
       values ($1, $2, 'Bea', 'bea@example.com', 'FR') returning id`,
      [publishedId, BUYER],
    );
    const requestId = request.rows[0].id;

    for (const userId of [OWNER, LEGACY]) {
      await asRole("authenticated", userId, "aal1");
      const drafts = await db.query("select id from listings where id = $1", [draftId]);
      expect(drafts.rows).toEqual([]);
      const hiddenUpdate = await db.query("update listings set status = 'hidden' where id = $1", [draftId]);
      expect(hiddenUpdate.rowCount).toBe(0);
      const requests = await db.query("select id from purchase_requests");
      expect(requests.rows).toEqual([]);
      const blocked = await db.query(
        "update purchase_requests set status = 'accepted' where id = $1",
        [requestId],
      );
      expect(blocked.rowCount).toBe(0);
    }

    await db.exec("reset role");
    const stillDraft = await db.query<{ status: string }>(
      "select status::text as status from listings where id = $1",
      [draftId],
    );
    expect(stillDraft.rows[0]?.status).toBe("draft");

    await asRole("authenticated", OWNER, "aal2");
    const visible = await db.query<{ id: string }>("select id from listings where id = $1", [draftId]);
    expect(visible.rows).toHaveLength(1);
    const hidden = await db.query("update listings set status = 'hidden' where id = $1", [draftId]);
    expect(hidden.rowCount).toBe(1);
    const accepted = await db.query(
      "update purchase_requests set status = 'accepted' where id = $1",
      [requestId],
    );
    expect(accepted.rowCount).toBe(1);

    await asRole("authenticated", MODERATOR, "aal2");
    expect(await isAdmin()).toBe(false);
    const moderatorDraft = await db.query("select id from listings where id = $1", [otherDraftId]);
    expect(moderatorDraft.rows).toEqual([]);
  });
});

test("protect triggers treat aal1 like the seller and aal2 like an admin", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(LEGACY, "Legacy", "admin");
    await grantRole(OWNER, "owner");

    for (const userId of [OWNER, LEGACY]) {
      const listingId = await insertListing(userId, "published");
      const media = await db.query<{ id: string }>(
        `insert into listing_media (listing_id, storage_path, exif_stripped, sort)
         values ($1, 'listings/own/1.jpg', false, 0)
         returning id`,
        [listingId],
      );
      const mediaId = media.rows[0].id;

      await asRole("authenticated", userId, "aal1");
      await expectRejected(() =>
        db.query("update listings set inspection_status = 'coming_soon' where id = $1", [listingId]),
      );
      await expectRejected(() => db.query("update listings set status = 'hidden' where id = $1", [listingId]));
      await expectRejected(() =>
        db.query("update listing_media set exif_stripped = true where id = $1", [mediaId]),
      );

      await asRole("authenticated", userId, "aal2");
      const hidden = await db.query("update listings set status = 'hidden' where id = $1", [listingId]);
      expect(hidden.rowCount).toBe(1);
      const inspected = await db.query(
        "update listings set inspection_status = 'coming_soon' where id = $1",
        [listingId],
      );
      expect(inspected.rowCount).toBe(1);
      const stripped = await db.query("update listing_media set exif_stripped = true where id = $1", [mediaId]);
      expect(stripped.rowCount).toBe(1);
    }
  });
});

test("changing the profile role needs aal2 even when a permissive policy exists", async () => {
  await scenario(async () => {
    await insertUser(LEGACY, "Legacy", "admin");
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");
    await db.exec("grant update (role) on public.profiles to authenticated");
    await db.exec(
      "create policy profiles_aal_probe on public.profiles for update to authenticated using (true) with check (true)",
    );

    await asRole("authenticated", LEGACY, "aal1");
    await expectRejected(() => db.query("update profiles set role = 'user' where id = $1", [LEGACY]));
    await asRole("authenticated", OWNER, "aal1");
    await expectRejected(() => db.query("update profiles set role = 'admin' where id = $1", [OWNER]));

    await asRole("authenticated", LEGACY, "aal2");
    const demoted = await db.query("update profiles set role = 'user' where id = $1", [LEGACY]);
    expect(demoted.rowCount).toBe(1);
    await asRole("authenticated", OWNER, "aal2");
    const promoted = await db.query("update profiles set role = 'admin' where id = $1", [OWNER]);
    expect(promoted.rowCount).toBe(1);
  });
});

test("role table grants stay closed for clients and open for service_role", async () => {
  const privileges = await db.query<{
    anon_select_catalog: boolean;
    auth_select_catalog: boolean;
    auth_insert_catalog: boolean;
    anon_select_assign: boolean;
    auth_select_assign: boolean;
    auth_insert_assign: boolean;
    auth_update_assign: boolean;
    auth_delete_assign: boolean;
    service_insert_assign: boolean;
    public_has_role: boolean;
    anon_has_role: boolean;
    auth_has_role: boolean;
    service_has_role: boolean;
    public_is_admin: boolean;
    anon_is_admin: boolean;
  }>(
    `select
       has_table_privilege('anon', 'public.app_roles', 'SELECT') as anon_select_catalog,
       has_table_privilege('authenticated', 'public.app_roles', 'SELECT') as auth_select_catalog,
       has_table_privilege('authenticated', 'public.app_roles', 'INSERT') as auth_insert_catalog,
       has_table_privilege('anon', 'public.user_roles', 'SELECT') as anon_select_assign,
       has_table_privilege('authenticated', 'public.user_roles', 'SELECT') as auth_select_assign,
       has_table_privilege('authenticated', 'public.user_roles', 'INSERT') as auth_insert_assign,
       has_table_privilege('authenticated', 'public.user_roles', 'UPDATE') as auth_update_assign,
       has_table_privilege('authenticated', 'public.user_roles', 'DELETE') as auth_delete_assign,
       has_table_privilege('service_role', 'public.user_roles', 'INSERT') as service_insert_assign,
       has_function_privilege('public', 'public.has_role(text)', 'EXECUTE') as public_has_role,
       has_function_privilege('anon', 'public.has_role(text)', 'EXECUTE') as anon_has_role,
       has_function_privilege('authenticated', 'public.has_role(text)', 'EXECUTE') as auth_has_role,
       has_function_privilege('service_role', 'public.has_role(text)', 'EXECUTE') as service_has_role,
       has_function_privilege('public', 'public.is_admin()', 'EXECUTE') as public_is_admin,
       has_function_privilege('anon', 'public.is_admin()', 'EXECUTE') as anon_is_admin`,
  );
  expect(privileges.rows[0]).toEqual({
    anon_select_catalog: false,
    auth_select_catalog: true,
    auth_insert_catalog: false,
    anon_select_assign: false,
    auth_select_assign: true,
    auth_insert_assign: false,
    auth_update_assign: false,
    auth_delete_assign: false,
    service_insert_assign: true,
    public_has_role: false,
    anon_has_role: true,
    auth_has_role: true,
    service_has_role: true,
    public_is_admin: false,
    anon_is_admin: true,
  });
});
