import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const OWNER = "88888888-8888-4888-8888-888888888888";
const PLAIN = "77777777-7777-4777-8777-777777777777";
const RESOLVE = "public.admin_resolve_error(uuid,boolean,text)";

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

async function grantRole(userId: string, role: string) {
  await db.query("insert into user_roles (user_id, role) values ($1, $2)", [userId, role]);
}

async function insertError(fingerprint: string) {
  const row = await db.query<{ id: string }>(
    `insert into error_log (source, level, message, path, fingerprint, count)
     values ('web', 'fatal', 'timeout', '/de/suche', $1, 2)
     returning id`,
    [fingerprint],
  );
  return row.rows[0].id;
}

test("the migration names nobody and only grants the resolve function to authenticated", async () => {
  const text = await readFile(repoPath("supabase/migrations/20261201150000_admin_a9.sql"), "utf8");
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  expect(text.toLowerCase()).not.toMatch(/password|api_key|service_role_key|sb_secret|@emporobot\./);
  expect(text).toContain("security definer");
  expect(text).toContain("set search_path = ''");
  expect(text).toContain("public.require_admin()");
  expect(text).toContain("public.record_admin_audit");
  expect(text).toContain("revoke all on function public.admin_resolve_error(uuid, boolean, text) from public, anon, authenticated");
  expect(text).toContain("grant execute on function public.admin_resolve_error(uuid, boolean, text) to authenticated");

  const privileges = await db.query<{
    public_exec: boolean;
    anon_exec: boolean;
    auth_exec: boolean;
    service_exec: boolean;
  }>(
    `select
       has_function_privilege('public', '${RESOLVE}', 'EXECUTE') as public_exec,
       has_function_privilege('anon', '${RESOLVE}', 'EXECUTE') as anon_exec,
       has_function_privilege('authenticated', '${RESOLVE}', 'EXECUTE') as auth_exec,
       has_function_privilege('service_role', '${RESOLVE}', 'EXECUTE') as service_exec`,
  );
  expect(privileges.rows[0]).toEqual({
    public_exec: false,
    anon_exec: false,
    auth_exec: true,
    service_exec: true,
  });
});

test("an aal2 admin resolves and reopens an error, and the audit row is written in the same call", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await grantRole(OWNER, "owner");
    const id = await insertError("fp-live");

    await asRole("anon");
    await expectRejected(() => db.query(`select public.admin_resolve_error($1, true, 'hinweis')`, [id]));

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejectedMatching(/admin required/, () =>
      db.query(`select public.admin_resolve_error($1, true, 'hinweis')`, [id]),
    );

    await asRole("authenticated", OWNER, "aal1");
    await expectRejectedMatching(/admin required/, () =>
      db.query(`select public.admin_resolve_error($1, true, 'hinweis')`, [id]),
    );

    await db.exec("reset role");
    const untouched = await db.query<{ resolved_at: string | null }>("select resolved_at from error_log where id = $1", [id]);
    expect(untouched.rows[0]?.resolved_at).toBeNull();
    expect((await db.query("select id from admin_audit_log where target_id = $1", [id])).rows).toEqual([]);

    await asRole("authenticated", OWNER, "aal2");
    await expectRejectedMatching(/note too long/, () =>
      db.query(`select public.admin_resolve_error($1, true, $2)`, [id, "x".repeat(501)]),
    );
    await db.query(`select public.admin_resolve_error($1, true, '   ')`, [id]);

    await db.exec("reset role");
    const resolved = await db.query<{ resolved_at: string | null; resolved_by: string; resolved_note: string | null }>(
      "select resolved_at, resolved_by, resolved_note from error_log where id = $1",
      [id],
    );
    expect(resolved.rows[0]?.resolved_at).toBeTruthy();
    expect(resolved.rows[0]?.resolved_by).toBe(OWNER);
    expect(resolved.rows[0]?.resolved_note).toBeNull();

    const audit = await db.query<{ action: string; reason: string | null; before_resolved: string; after_resolved: string }>(
      `select action, reason, before->>'resolved' as before_resolved, after->>'resolved' as after_resolved
       from admin_audit_log where target_id = $1`,
      [id],
    );
    expect(audit.rows).toEqual([{ action: "error.resolve", reason: null, before_resolved: "false", after_resolved: "true" }]);

    await expectRejectedMatching(/append-only|cannot be deleted/, () =>
      db.query("update admin_audit_log set reason = 'nein' where target_id = $1", [id]),
    );
    await expectRejectedMatching(/cannot be deleted|append-only/, () =>
      db.query("delete from admin_audit_log where target_id = $1", [id]),
    );

    await asRole("authenticated", OWNER, "aal2");
    await db.query(`select public.admin_resolve_error($1, false, 'erneut')`, [id]);
    await db.exec("reset role");

    const reopened = await db.query<{ resolved_at: string | null; resolved_note: string | null }>(
      "select resolved_at, resolved_note from error_log where id = $1",
      [id],
    );
    expect(reopened.rows[0]).toEqual({ resolved_at: null, resolved_note: null });
    const actions = await db.query<{ action: string; reason: string | null }>(
      "select action, reason from admin_audit_log where target_id = $1 order by action",
      [id],
    );
    expect(actions.rows).toEqual([
      { action: "error.reopen", reason: "erneut" },
      { action: "error.resolve", reason: null },
    ]);
  });
});

test("resolution columns stay put unless admin_resolve_error runs, and a deleted account only clears resolved_by", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");
    const id = await insertError("fp-guard");

    await expectRejectedMatching(/admin_resolve_error/, () =>
      db.query("update error_log set resolved_at = now() where id = $1", [id]),
    );
    await expectRejectedMatching(/admin_resolve_error/, () =>
      db.query("insert into error_log (source, level, message, fingerprint, resolved_at) values ('edge', 'warn', 'nein', 'fp-set', now())"),
    );

    await db.exec("set local role service_role");
    await db.query("update error_log set count = count + 1, last_seen_at = now() where id = $1", [id]);
    await expectRejectedMatching(/admin_resolve_error/, () =>
      db.query("update error_log set resolved_note = 'nein' where id = $1", [id]),
    );
    await db.exec("reset role");

    await asRole("authenticated", OWNER, "aal2");
    await db.query(`select public.admin_resolve_error($1, true, 'gesehen')`, [id]);
    await db.exec("reset role");

    const beforeDelete = await db.query<{ count: number; resolved_note: string | null }>(
      "select count, resolved_note from error_log where id = $1",
      [id],
    );
    expect(beforeDelete.rows[0]).toEqual({ count: 3, resolved_note: "gesehen" });

    await db.query("delete from auth.users where id = $1", [OWNER]);
    const afterDelete = await db.query<{ resolved_by: string | null; resolved_note: string | null; resolved: boolean }>(
      "select resolved_by, resolved_note, resolved_at is not null as resolved from error_log where id = $1",
      [id],
    );
    expect(afterDelete.rows[0]).toEqual({ resolved_by: null, resolved_note: "gesehen", resolved: true });

    const left = await db.query("select id from admin_audit_log where target_id = $1 and action = 'error.resolve'", [id]);
    expect(left.rows).toHaveLength(1);
    await expectRejectedMatching(/append-only|cannot be deleted/, () =>
      db.query("delete from admin_audit_log where target_id = $1", [id]),
    );
  });
});
