import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

const OWNER = "88888888-8888-4888-8888-888888888888";
const PLAIN = "77777777-7777-4777-8777-777777777777";

let db: PGlite;

beforeAll(async () => {
  db = await createMigratedDb();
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

async function insertUser(id: string, name: string) {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, 'privat', 'DE', 'de', 'EUR', 'user')
     on conflict (id) do update set
       display_name = excluded.display_name,
       seller_type = excluded.seller_type,
       country = excluded.country,
       locale = excluded.locale,
       display_currency = excluded.display_currency,
       role = excluded.role`,
    [id, name],
  );
}

test("anon and authenticated can no longer insert into the waitlist", async () => {
  await scenario(async () => {
    await asRole("anon");
    await expectRejected(() => db.query("insert into waitlist (email, locale) values ('ada@example.com', 'de')"));
    await expectRejected(() => db.query("select email from waitlist"));

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejected(() => db.query("insert into waitlist (email, locale) values ('bea@example.com', 'en')"));
    await expectRejected(() => db.query("update waitlist set locale = 'en'"));
  });
});

test("only an admin at aal2 can read and delete waitlist rows", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await db.query("insert into user_roles (user_id, role) values ($1, 'owner')", [OWNER]);
    const inserted = await db.query<{ id: string }>(
      "insert into waitlist (email, locale) values ('ada@example.com', 'de') returning id",
    );
    const id = inserted.rows[0].id;

    await asRole("authenticated", PLAIN, "aal2");
    expect((await db.query("select email from waitlist")).rows).toEqual([]);

    await asRole("authenticated", OWNER, "aal1");
    expect((await db.query("select email from waitlist")).rows).toEqual([]);
    await expectRejected(() => db.query("delete from waitlist where email = 'ada@example.com'"));
    await expectRejected(() => db.query("select public.admin_delete_waitlist($1, 'aufraeumen')", [id]));

    await db.exec("reset role");
    expect((await db.query("select email from waitlist")).rows).toEqual([{ email: "ada@example.com" }]);

    await asRole("authenticated", OWNER, "aal2");
    expect((await db.query("select email, status from waitlist")).rows).toEqual([
      { email: "ada@example.com", status: "pending" },
    ]);
    await expectRejected(() => db.query("update waitlist set locale = 'en'"));
    await expectRejected(() => db.query("delete from waitlist where email = 'ada@example.com'"));
    await db.query("select public.admin_delete_waitlist($1, 'aufraeumen')", [id]);

    await db.exec("reset role");
    expect((await db.query("select email from waitlist")).rows).toEqual([]);
    const audit = await db.query<{ action: string }>(
      "select action from admin_audit_log where target_id = $1",
      [id],
    );
    expect(audit.rows.map((row) => row.action)).toEqual(["waitlist.delete"]);
  });
});

test("purge_waitlist_unconfirmed deletes stale pending rows and legacy rows without consent", async () => {
  await scenario(async () => {
    await db.query(
      `insert into waitlist (email, locale, status, created_at, consent_at, confirmed_at)
       values
         ('legacy@example.com', 'de', 'pending', now() - interval '8 days', null, null),
         ('old-doi@example.com', 'de', 'pending', now() - interval '8 days', now() - interval '8 days', null),
         ('young@example.com', 'de', 'pending', now() - interval '1 day', null, null),
         ('renewed@example.com', 'de', 'pending', now() - interval '8 days', now() - interval '1 day', null),
         ('kept@example.com', 'de', 'confirmed', now() - interval '30 days', now() - interval '30 days', now() - interval '30 days')`,
    );

    await db.exec("set local role service_role");
    const removed = await db.query<{ removed: number | string }>(
      "select public.purge_waitlist_unconfirmed() as removed",
    );
    expect(Number(removed.rows[0]?.removed)).toBe(2);

    await db.exec("reset role");
    const left = await db.query<{ email: string }>("select email from waitlist order by email");
    expect(left.rows.map((row) => row.email)).toEqual([
      "kept@example.com",
      "renewed@example.com",
      "young@example.com",
    ]);
  });
});

test("purge_waitlist_unconfirmed is security definer and executable only by service_role", async () => {
  const fn = await db.query<{ prosecdef: boolean; proconfig: string[] | null }>(
    `select p.prosecdef, p.proconfig
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'purge_waitlist_unconfirmed'`,
  );
  expect(fn.rows[0]?.prosecdef).toBe(true);
  expect(fn.rows[0]?.proconfig?.join(" ")).toMatch(/search_path=/);

  const grants = await db.query<{
    pub: boolean;
    anon: boolean;
    authenticated: boolean;
    service_role: boolean;
  }>(
    `select
       has_function_privilege('public', 'public.purge_waitlist_unconfirmed()', 'execute') as pub,
       has_function_privilege('anon', 'public.purge_waitlist_unconfirmed()', 'execute') as anon,
       has_function_privilege('authenticated', 'public.purge_waitlist_unconfirmed()', 'execute') as authenticated,
       has_function_privilege('service_role', 'public.purge_waitlist_unconfirmed()', 'execute') as service_role`,
  );
  expect(grants.rows[0]).toEqual({ pub: false, anon: false, authenticated: false, service_role: true });

  await scenario(async () => {
    await asRole("anon");
    await expectRejected(() => db.query("select public.purge_waitlist_unconfirmed()"));
    await asRole("authenticated", PLAIN, "aal2");
    await expectRejected(() => db.query("select public.purge_waitlist_unconfirmed()"));
  });

  const indexes = await db.query<{ indexname: string }>(
    `select indexname from pg_indexes
     where schemaname = 'public' and tablename = 'waitlist' and indexname like 'waitlist_%idx'
     order by indexname`,
  );
  expect(indexes.rows.map((row) => row.indexname)).toEqual([
    "waitlist_confirm_token_hash_idx",
    "waitlist_status_idx",
    "waitlist_unsubscribe_token_hash_idx",
  ]);
});
