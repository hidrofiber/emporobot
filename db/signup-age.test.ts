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
  const result = await db.query<{
    seller_type: string;
    display_name: string;
    company_name: string | null;
    terms_version: string | null;
    age_confirmed_at: string | null;
    terms_accepted_at: string | null;
  }>(
    `select seller_type::text as seller_type, display_name, company_name, terms_version,
            age_confirmed_at::text as age_confirmed_at, terms_accepted_at::text as terms_accepted_at
     from profiles where id = $1`,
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

test("a profile is created only after age and terms are confirmed", async () => {
  await scenario(async () => {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'ada@example.com', '{"seller_type":"privat","display_name":"Ada"}'::jsonb, '{"provider":"email"}'::jsonb)`,
      [EMAIL],
    );
    expect(await profile(EMAIL)).toBeNull();
    await db.query("delete from auth.users where id = $1", [EMAIL]);
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'ada@example.com', '{"seller_type":"privat","display_name":"Ada","age_confirmed":"true","terms_accepted":"true"}'::jsonb, '{"provider":"email"}'::jsonb)`,
      [EMAIL],
    );
    expect(await profile(EMAIL)).toMatchObject({
      seller_type: "privat",
      display_name: "Ada",
      terms_version: "1.0",
    });
    expect((await profile(EMAIL))?.age_confirmed_at).toBeTruthy();
    expect((await profile(EMAIL))?.terms_accepted_at).toBeTruthy();

    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
       values ($1, 'bee@example.com', '{"name":"Bee"}'::jsonb, '{"provider":"google"}'::jsonb)`,
      [GOOGLE],
    );
    expect(await profile(GOOGLE)).toBeNull();

    await asUser(GOOGLE);
    await db.exec("savepoint denied");
    await expect(
      db.query(
        `insert into profiles (id, display_name, seller_type, country, locale, display_currency)
         values ($1, 'Bee', 'privat', 'DE', 'de', 'EUR')`,
        [GOOGLE],
      ),
    ).rejects.toThrow();
    await db.exec("rollback to savepoint denied");
    expect(await profile(GOOGLE)).toBeNull();

    await db.exec("savepoint age");
    await expect(
      db.query(`select public.complete_own_profile(false, true, 'privat', '', '', 'de', 'Bee')`),
    ).rejects.toThrow(/age confirmation/);
    await db.exec("rollback to savepoint age");
    await db.exec("savepoint terms");
    await expect(
      db.query(`select public.complete_own_profile(true, false, 'privat', '', '', 'de', 'Bee')`),
    ).rejects.toThrow(/terms acceptance/);
    await db.exec("rollback to savepoint terms");
    expect(await profile(GOOGLE)).toBeNull();

    await db.query(
      `select public.complete_own_profile(true, true, 'haendler', ' Bee GmbH ', ' de 1 ', 'en', 'Bee')`,
    );
    expect(await profile(GOOGLE)).toMatchObject({
      seller_type: "haendler",
      display_name: "Bee",
      company_name: "Bee GmbH",
      terms_version: "1.0",
    });
    expect((await profile(GOOGLE))?.age_confirmed_at).toBeTruthy();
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
    await db.query(`select public.complete_own_profile(true, true, 'privat', '', '', 'de', 'Cay')`);
    await db.query(`select public.complete_own_profile(true, true, 'haendler', 'Neu', 'DE9', 'en', 'Anders')`);
    expect(await profile(LATER)).toMatchObject({ seller_type: "privat", display_name: "Cay", company_name: null });
  });
});
