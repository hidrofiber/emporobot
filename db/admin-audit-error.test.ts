import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const OWNER = "88888888-8888-4888-8888-888888888888";
const PLAIN = "77777777-7777-4777-8777-777777777777";
const LEGACY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ACTOR = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const AUDIT_FN = "public.record_admin_audit(uuid,text,text,text,text,jsonb,jsonb,text)";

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

async function asDbRole(role: "service_role" | "emporobot_migrator") {
  await db.exec("reset role");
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

async function grantRole(userId: string, role: string) {
  await db.query("insert into user_roles (user_id, role) values ($1, $2)", [userId, role]);
}

async function insertAudit(atSql: string, actorId: string | null = null) {
  const row = await db.query<{ id: string }>(
    `insert into admin_audit_log (
       at, actor_id, actor_aal, action, target_table, target_id, reason
     ) values (
       ${atSql}, $1, 'service', 'waitlist.delete', 'waitlist', 'row-1', 'aufraeumen'
     ) returning id`,
    [actorId],
  );
  return row.rows[0].id;
}

async function insertError(lastSeenSql: string, fingerprint: string) {
  const row = await db.query<{ id: string }>(
    `insert into error_log (at, last_seen_at, source, level, message, fingerprint)
     values (${lastSeenSql}, ${lastSeenSql}, 'edge', 'warn', 'hinweis', $1)
     returning id`,
    [fingerprint],
  );
  return row.rows[0].id;
}

test("the migration names no person and stores no address columns", async () => {
  const text = await readFile(
    repoPath("supabase/migrations/20261130215153_admin_audit_error.sql"),
    "utf8",
  );
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  expect(text.toLowerCase()).not.toMatch(/password|api_key|service_role_key|sb_secret/);

  const auditColumns = await db.query<{ column_name: string }>(
    `select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'admin_audit_log'
     order by ordinal_position`,
  );
  expect(auditColumns.rows.map((row) => row.column_name)).toEqual([
    "id",
    "at",
    "actor_id",
    "actor_aal",
    "action",
    "target_table",
    "target_id",
    "before",
    "after",
    "reason",
  ]);

  const errorColumns = await db.query<{ column_name: string }>(
    `select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'error_log'
     order by ordinal_position`,
  );
  expect(errorColumns.rows.map((row) => row.column_name)).toEqual([
    "id",
    "at",
    "last_seen_at",
    "source",
    "level",
    "code",
    "message",
    "path",
    "release",
    "fingerprint",
    "count",
    "resolved_at",
    "resolved_by",
    "resolved_note",
  ]);
  const names = errorColumns.rows.map((row) => row.column_name);
  expect(names).not.toContain("ip");
  expect(names).not.toContain("email");
});

test("anon, a plain user, and an admin at aal1 cannot see or write either log", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await insertUser(LEGACY, "Legacy", "admin");
    await grantRole(OWNER, "owner");
    const auditId = await insertAudit("now()");
    const errorId = await insertError("now()", "fp-hidden");

    await asRole("anon");
    await expectRejected(() => db.query("select id from admin_audit_log"));
    await expectRejected(() => db.query("select id from error_log"));

    const readers: { role: "anon" | "authenticated"; userId?: string; aal?: "aal1" | "aal2" }[] = [
      { role: "anon" },
      { role: "authenticated", userId: PLAIN, aal: "aal2" },
      { role: "authenticated", userId: OWNER, aal: "aal1" },
      { role: "authenticated", userId: LEGACY, aal: "aal1" },
    ];
    for (const reader of readers) {
      await asRole(reader.role, reader.userId, reader.aal);
      if (reader.role === "authenticated") {
        const audit = await db.query("select id from admin_audit_log");
        const errors = await db.query("select id from error_log");
        expect(audit.rows).toEqual([]);
        expect(errors.rows).toEqual([]);
      }
      await expectRejected(() =>
        db.query(
          `insert into admin_audit_log (actor_aal, action, target_table)
           values ('aal2', 'waitlist.delete', 'waitlist')`,
        ),
      );
      await expectRejected(() =>
        db.query("update admin_audit_log set reason = 'nein' where id = $1", [auditId]),
      );
      await expectRejected(() => db.query("delete from admin_audit_log where id = $1", [auditId]));
      await expectRejected(() =>
        db.query(
          `insert into error_log (source, level, message, fingerprint)
           values ('web', 'error', 'nein', 'fp-client')`,
        ),
      );
      await expectRejected(() => db.query("update error_log set count = 2 where id = $1", [errorId]));
      await expectRejected(() => db.query("delete from error_log where id = $1", [errorId]));
    }

    await db.exec("reset role");
    const auditLeft = await db.query("select id from admin_audit_log where id = $1", [auditId]);
    const errorLeft = await db.query<{ count: number }>(
      "select count from error_log where id = $1",
      [errorId],
    );
    expect(auditLeft.rows).toHaveLength(1);
    expect(errorLeft.rows[0]?.count).toBe(1);
  });
});

test("an admin at aal2 can read both logs and cannot write them", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(LEGACY, "Legacy", "admin");
    await grantRole(OWNER, "owner");
    const auditId = await insertAudit("now()", OWNER);
    await insertError("now()", "fp-visible");

    for (const userId of [OWNER, LEGACY]) {
      await asRole("authenticated", userId, "aal2");
      const audit = await db.query<{ action: string; actor_id: string }>(
        "select action, actor_id from admin_audit_log where id = $1",
        [auditId],
      );
      expect(audit.rows).toEqual([{ action: "waitlist.delete", actor_id: OWNER }]);
      const errors = await db.query<{ fingerprint: string }>(
        "select fingerprint from error_log order by fingerprint",
      );
      expect(errors.rows).toEqual([{ fingerprint: "fp-visible" }]);

      await expectRejected(() =>
        db.query(
          `insert into admin_audit_log (actor_aal, action, target_table)
           values ('aal2', 'role.grant', 'user_roles')`,
        ),
      );
      await expectRejected(() =>
        db.query("update admin_audit_log set reason = 'nein' where id = $1", [auditId]),
      );
      await expectRejected(() => db.query("delete from admin_audit_log where id = $1", [auditId]));
      await expectRejected(() =>
        db.query(
          `insert into error_log (source, level, message, fingerprint)
           values ('web', 'error', 'nein', 'fp-admin')`,
        ),
      );
      await expectRejected(() =>
        db.query("update error_log set message = 'nein' where fingerprint = 'fp-visible'"),
      );
      await expectRejected(() => db.query("delete from error_log where fingerprint = 'fp-visible'"));
    }
  });
});

test("audit checks reject blank actions and unknown assurance levels", async () => {
  await scenario(async () => {
    await expectRejected(() =>
      db.query(
        `insert into admin_audit_log (actor_aal, action, target_table)
         values ('aal3', 'waitlist.delete', 'waitlist')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into admin_audit_log (actor_aal, action, target_table)
         values ('aal2', '', 'waitlist')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into admin_audit_log (actor_aal, action, target_table)
         values ('aal2', '   ', 'waitlist')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into admin_audit_log (actor_aal, action, target_table)
         values ('service', 'waitlist.delete', '  ')`,
      ),
    );

    const stored = await db.query<{ id: string }>(
      `insert into admin_audit_log (actor_aal, action, target_table, before, after)
       values ('aal1', 'role.grant', 'user_roles', '{"role":"user"}'::jsonb, '{"role":"owner"}'::jsonb)
       returning id`,
    );
    expect(stored.rows).toHaveLength(1);
  });
});

test("audit rows cannot be updated, deleted, or truncated", async () => {
  await scenario(async () => {
    const freshId = await insertAudit("now()");
    const oldId = await insertAudit("now() - interval '3 years' - interval '1 day'");

    for (const role of [undefined, "service_role", "emporobot_migrator"] as const) {
      if (role) await asDbRole(role);
      else await db.exec("reset role");

      await expectRejectedMatching(/append-only/, () =>
        db.query("update admin_audit_log set reason = 'geaendert' where id = $1", [freshId]),
      );
      await expectRejectedMatching(/cannot be deleted/, () =>
        db.query("delete from admin_audit_log where id = $1", [freshId]),
      );
      await expectRejectedMatching(/cannot be deleted/, () =>
        db.query("delete from admin_audit_log where id = $1", [oldId]),
      );
      if (role === "service_role") {
        await expectRejected(() => db.exec("truncate admin_audit_log"));
      } else {
        await expectRejectedMatching(/append-only/, () => db.exec("truncate admin_audit_log"));
      }
    }

    await db.exec("reset role");
    const left = await db.query<{ id: string }>("select id from admin_audit_log order by at");
    expect(left.rows.map((row) => row.id)).toEqual([oldId, freshId]);
  });
});

test("the purge flag deletes only audit rows older than 3 years", async () => {
  await scenario(async () => {
    const freshId = await insertAudit("now()");
    const boundaryId = await insertAudit("now() - interval '3 years'");
    const oldId = await insertAudit("now() - interval '3 years' - interval '1 second'");

    await db.query("select set_config('emporobot.allow_audit_purge', 'on', true)");
    await expectRejectedMatching(/append-only/, () =>
      db.query("update admin_audit_log set reason = 'geaendert' where id = $1", [oldId]),
    );
    await expectRejectedMatching(/cannot be deleted/, () =>
      db.query("delete from admin_audit_log where id = $1", [freshId]),
    );
    await expectRejectedMatching(/cannot be deleted/, () =>
      db.query("delete from admin_audit_log where id = $1", [boundaryId]),
    );

    await asDbRole("service_role");
    await expectRejectedMatching(/cannot be deleted/, () =>
      db.query("delete from admin_audit_log where id = $1", [freshId]),
    );
    const removed = await db.query("delete from admin_audit_log where id = $1", [oldId]);
    expect(removed.rowCount).toBe(1);

    await db.exec("reset role");
    const left = await db.query<{ id: string }>("select id from admin_audit_log order by at");
    expect(left.rows.map((row) => row.id)).toEqual([boundaryId, freshId]);
  });
});

test("purge_admin_audit_log removes only rows older than 3 years and clears the flag", async () => {
  await scenario(async () => {
    const freshId = await insertAudit("now() - interval '1 day'");
    const boundaryId = await insertAudit("now() - interval '3 years'");
    await insertAudit("now() - interval '4 years'");
    await insertAudit("now() - interval '3 years' - interval '1 hour'");

    await asDbRole("service_role");
    const purged = await db.query<{ removed: number }>(
      "select public.purge_admin_audit_log() as removed",
    );
    expect(purged.rows[0]?.removed).toBe(2);

    const flag = await db.query<{ value: string | null }>(
      "select current_setting('emporobot.allow_audit_purge', true) as value",
    );
    expect(flag.rows[0]?.value).toBe("off");

    await db.exec("reset role");
    const anotherOld = await db.query<{ id: string }>(
      `insert into admin_audit_log (at, actor_aal, action, target_table)
       values (now() - interval '5 years', 'service', 'role.grant', 'user_roles')
       returning id`,
    );
    await asDbRole("service_role");
    await expectRejectedMatching(/cannot be deleted/, () =>
      db.query("delete from admin_audit_log where id = $1", [anotherOld.rows[0].id]),
    );

    await db.exec("reset role");
    const left = await db.query<{ id: string }>("select id from admin_audit_log order by at");
    expect(left.rows.map((row) => row.id)).toEqual([
      anotherOld.rows[0].id,
      boundaryId,
      freshId,
    ]);
  });
});

test("deleting the auth user clears actor_id and keeps the audit row", async () => {
  await scenario(async () => {
    await insertUser(ACTOR, "Actor");
    const id = await insertAudit("now()", ACTOR);

    await expectRejectedMatching(/append-only/, () =>
      db.query("update admin_audit_log set actor_id = null where id = $1", [id]),
    );
    await expectRejectedMatching(/append-only/, () =>
      db.query("update admin_audit_log set actor_id = null, reason = 'nein' where id = $1", [id]),
    );

    await db.query("delete from auth.users where id = $1", [ACTOR]);
    const row = await db.query<{
      actor_id: string | null;
      action: string;
      target_table: string;
      reason: string;
    }>(
      `select actor_id, action, target_table, reason
       from admin_audit_log where id = $1`,
      [id],
    );
    expect(row.rows).toEqual([
      {
        actor_id: null,
        action: "waitlist.delete",
        target_table: "waitlist",
        reason: "aufraeumen",
      },
    ]);
  });
});

test("record_admin_audit and both purge functions are not executable by clients", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");
    await insertAudit("now() - interval '4 years'");
    await insertError("now() - interval '40 days'", "fp-old");

    const callAudit = () =>
      db.query(
        `select public.record_admin_audit($1::uuid, 'aal2', 'role.grant', 'user_roles', $2, null, '{"role":"owner"}'::jsonb, 'vergeben')`,
        [OWNER, OWNER],
      );
    const callAuditPurge = () => db.query("select public.purge_admin_audit_log()");
    const callErrorPurge = () => db.query("select public.purge_error_log()");

    for (const act of [
      () => asRole("anon"),
      () => asRole("authenticated", OWNER, "aal2"),
    ]) {
      await act();
      await expectRejected(callAudit);
      await expectRejected(callAuditPurge);
      await expectRejected(callErrorPurge);
    }

    await asDbRole("service_role");
    const written = await db.query<{ id: string }>(
      `select public.record_admin_audit(
         $1::uuid, 'service', 'role.grant', 'user_roles', $2, null, '{"role":"owner"}'::jsonb, 'vergeben'
       ) as id`,
      [OWNER, OWNER],
    );
    expect(written.rows[0]?.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    const auditPurged = await db.query<{ removed: number }>(
      "select public.purge_admin_audit_log() as removed",
    );
    expect(auditPurged.rows[0]?.removed).toBe(1);
    const errorPurged = await db.query<{ removed: number }>(
      "select public.purge_error_log() as removed",
    );
    expect(errorPurged.rows[0]?.removed).toBe(1);

    await db.exec("reset role");
    const fresh = await db.query<{ actor_aal: string; action: string }>(
      "select actor_aal, action from admin_audit_log",
    );
    expect(fresh.rows).toEqual([{ actor_aal: "service", action: "role.grant" }]);
    const errors = await db.query("select id from error_log");
    expect(errors.rows).toEqual([]);

    await asDbRole("emporobot_migrator");
    const asOwner = await db.query<{ id: string }>(
      `select public.record_admin_audit(null, 'aal1', 'listing.hide', 'listings') as id`,
    );
    expect(asOwner.rows).toHaveLength(1);
  });
});

test("error_log checks reject unknown source, unknown level, long messages, and count below 1", async () => {
  await scenario(async () => {
    await expectRejected(() =>
      db.query(
        `insert into error_log (source, level, message, fingerprint)
         values ('browser', 'error', 'nein', 'fp-source')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into error_log (source, level, message, fingerprint)
         values ('web', 'info', 'nein', 'fp-level')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into error_log (source, level, message, fingerprint)
         values ('db', 'fatal', $1, 'fp-long')`,
        ["x".repeat(501)],
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into error_log (source, level, message, fingerprint, count)
         values ('web', 'error', 'nein', 'fp-zero', 0)`,
      ),
    );

    const stored = await db.query<{ count: number; message: string }>(
      `insert into error_log (source, level, message, fingerprint)
       values ('web', 'fatal', $1, 'fp-ok')
       returning count, message`,
      ["x".repeat(500)],
    );
    expect(stored.rows[0]?.count).toBe(1);
    expect(stored.rows[0]?.message).toHaveLength(500);
  });
});

test("service_role can insert and update error_log, and purge_error_log keeps rows seen within 30 days", async () => {
  await scenario(async () => {
    const freshId = await insertError("now()", "fp-fresh");
    const boundaryId = await insertError("now() - interval '30 days'", "fp-boundary");
    const seenAgain = await insertError("now() - interval '2 days'", "fp-seen");
    await db.query("update error_log set at = now() - interval '90 days' where id = $1", [seenAgain]);
    await insertError("now() - interval '30 days' - interval '1 second'", "fp-old");
    await insertError("now() - interval '60 days'", "fp-older");

    await asDbRole("service_role");
    await db.query(
      `insert into error_log (source, level, code, message, path, release, fingerprint)
       values ('web', 'error', 'E_LOAD', 'Seite leer', '/de', '2026.11.30', 'fp-web')`,
    );
    const updated = await db.query(
      "update error_log set count = count + 1, last_seen_at = now() where fingerprint = 'fp-web'",
    );
    expect(updated.rowCount).toBe(1);
    await expectRejected(() => db.query("delete from error_log where fingerprint = 'fp-fresh'"));

    const purged = await db.query<{ removed: number }>("select public.purge_error_log() as removed");
    expect(purged.rows[0]?.removed).toBe(2);

    await db.exec("reset role");
    const left = await db.query<{ fingerprint: string; count: number }>(
      "select fingerprint, count from error_log order by fingerprint",
    );
    expect(left.rows).toEqual([
      { fingerprint: "fp-boundary", count: 1 },
      { fingerprint: "fp-fresh", count: 1 },
      { fingerprint: "fp-seen", count: 1 },
      { fingerprint: "fp-web", count: 2 },
    ]);
    const ids = await db.query<{ id: string }>("select id from error_log where id = any($1::uuid[])", [
      [freshId, boundaryId, seenAgain],
    ]);
    expect(ids.rows).toHaveLength(3);
  });
});

test("log grants stay closed for clients and open for service_role and the owner", async () => {
  const privileges = await db.query<{
    anon_select_audit: boolean;
    auth_select_audit: boolean;
    auth_insert_audit: boolean;
    auth_update_audit: boolean;
    auth_delete_audit: boolean;
    service_insert_audit: boolean;
    service_update_audit: boolean;
    service_delete_audit: boolean;
    anon_select_error: boolean;
    auth_select_error: boolean;
    auth_insert_error: boolean;
    service_insert_error: boolean;
    service_update_error: boolean;
    service_delete_error: boolean;
    public_record: boolean;
    anon_record: boolean;
    auth_record: boolean;
    service_record: boolean;
    owner_record: boolean;
    public_purge_audit: boolean;
    anon_purge_audit: boolean;
    auth_purge_audit: boolean;
    service_purge_audit: boolean;
    owner_purge_audit: boolean;
    public_purge_error: boolean;
    anon_purge_error: boolean;
    auth_purge_error: boolean;
    service_purge_error: boolean;
    owner_purge_error: boolean;
  }>(
    `select
       has_table_privilege('anon', 'public.admin_audit_log', 'SELECT') as anon_select_audit,
       has_table_privilege('authenticated', 'public.admin_audit_log', 'SELECT') as auth_select_audit,
       has_table_privilege('authenticated', 'public.admin_audit_log', 'INSERT') as auth_insert_audit,
       has_table_privilege('authenticated', 'public.admin_audit_log', 'UPDATE') as auth_update_audit,
       has_table_privilege('authenticated', 'public.admin_audit_log', 'DELETE') as auth_delete_audit,
       has_table_privilege('service_role', 'public.admin_audit_log', 'INSERT') as service_insert_audit,
       has_table_privilege('service_role', 'public.admin_audit_log', 'UPDATE') as service_update_audit,
       has_table_privilege('service_role', 'public.admin_audit_log', 'DELETE') as service_delete_audit,
       has_table_privilege('anon', 'public.error_log', 'SELECT') as anon_select_error,
       has_table_privilege('authenticated', 'public.error_log', 'SELECT') as auth_select_error,
       has_table_privilege('authenticated', 'public.error_log', 'INSERT') as auth_insert_error,
       has_table_privilege('service_role', 'public.error_log', 'INSERT') as service_insert_error,
       has_table_privilege('service_role', 'public.error_log', 'UPDATE') as service_update_error,
       has_table_privilege('service_role', 'public.error_log', 'DELETE') as service_delete_error,
       has_function_privilege('public', '${AUDIT_FN}', 'EXECUTE') as public_record,
       has_function_privilege('anon', '${AUDIT_FN}', 'EXECUTE') as anon_record,
       has_function_privilege('authenticated', '${AUDIT_FN}', 'EXECUTE') as auth_record,
       has_function_privilege('service_role', '${AUDIT_FN}', 'EXECUTE') as service_record,
       has_function_privilege('emporobot_migrator', '${AUDIT_FN}', 'EXECUTE') as owner_record,
       has_function_privilege('public', 'public.purge_admin_audit_log()', 'EXECUTE') as public_purge_audit,
       has_function_privilege('anon', 'public.purge_admin_audit_log()', 'EXECUTE') as anon_purge_audit,
       has_function_privilege('authenticated', 'public.purge_admin_audit_log()', 'EXECUTE') as auth_purge_audit,
       has_function_privilege('service_role', 'public.purge_admin_audit_log()', 'EXECUTE') as service_purge_audit,
       has_function_privilege('emporobot_migrator', 'public.purge_admin_audit_log()', 'EXECUTE') as owner_purge_audit,
       has_function_privilege('public', 'public.purge_error_log()', 'EXECUTE') as public_purge_error,
       has_function_privilege('anon', 'public.purge_error_log()', 'EXECUTE') as anon_purge_error,
       has_function_privilege('authenticated', 'public.purge_error_log()', 'EXECUTE') as auth_purge_error,
       has_function_privilege('service_role', 'public.purge_error_log()', 'EXECUTE') as service_purge_error,
       has_function_privilege('emporobot_migrator', 'public.purge_error_log()', 'EXECUTE') as owner_purge_error`,
  );
  expect(privileges.rows[0]).toEqual({
    anon_select_audit: false,
    auth_select_audit: true,
    auth_insert_audit: false,
    auth_update_audit: false,
    auth_delete_audit: false,
    service_insert_audit: false,
    service_update_audit: true,
    service_delete_audit: true,
    anon_select_error: false,
    auth_select_error: true,
    auth_insert_error: false,
    service_insert_error: true,
    service_update_error: true,
    service_delete_error: false,
    public_record: false,
    anon_record: false,
    auth_record: false,
    service_record: true,
    owner_record: true,
    public_purge_audit: false,
    anon_purge_audit: false,
    auth_purge_audit: false,
    service_purge_audit: true,
    owner_purge_audit: true,
    public_purge_error: false,
    anon_purge_error: false,
    auth_purge_error: false,
    service_purge_error: true,
    owner_purge_error: true,
  });
});
