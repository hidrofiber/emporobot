import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

const EMAIL = "a4000000-0000-4000-8000-000000000001";
const GOOGLE = "a4000000-0000-4000-8000-000000000002";
const LATER = "a4000000-0000-4000-8000-000000000003";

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
    await db.exec("reset role");
  }
}

async function profile(id: string) {
  const result = await db.query<{ seller_type: string; display_name: string; company_name: string | null }>(
    "select seller_type::text as seller_type, display_name, company_name from profiles where id = $1",
    [id],
  );
  return result.rows[0] ?? null;
}

async function asUser(id: string) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [id]);
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: id })]);
  await db.exec("set local role authenticated");
}

test("email signup still creates a profile and google signup waits for the age confirmation", async () => {
  await scenario(async () => {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'ada@example.com', '{"seller_type":"privat","display_name":"Ada"}'::jsonb, '{"provider":"email"}'::jsonb)`,
      [EMAIL],
    );
    expect(await profile(EMAIL)).toMatchObject({ seller_type: "privat", display_name: "Ada" });

    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'bee@example.com', '{"name":"Bee"}'::jsonb, '{"provider":"google"}'::jsonb)`,
      [GOOGLE],
    );
    expect(await profile(GOOGLE)).toBeNull();

    await asUser(GOOGLE);
    await db.exec("savepoint age");
    await expect(
      db.query(`select public.complete_own_profile(false, 'privat', '', '', 'de', 'Bee')`),
    ).rejects.toThrow(/age confirmation/);
    await db.exec("rollback to savepoint age");
    expect(await profile(GOOGLE)).toBeNull();

    await db.query(
      `select public.complete_own_profile(true, 'haendler', ' Bee GmbH ', ' de 1 ', 'en', 'Bee')`,
    );
    expect(await profile(GOOGLE)).toEqual({
      seller_type: "haendler",
      display_name: "Bee",
      company_name: "Bee GmbH",
    });
  });
});

test("a second completion does not replace an existing profile", async () => {
  await scenario(async () => {
    await db.query(
      `insert into auth.users (id, email, raw_app_meta_data)
       values ($1, 'cay@example.com', '{"provider":"google"}'::jsonb)`,
      [LATER],
    );
    await asUser(LATER);
    await db.query(`select public.complete_own_profile(true, 'privat', '', '', 'de', 'Cay')`);
    await db.query(`select public.complete_own_profile(true, 'haendler', 'Neu', 'DE9', 'en', 'Anders')`);
    expect(await profile(LATER)).toMatchObject({ seller_type: "privat", display_name: "Cay", company_name: null });
  });
});
