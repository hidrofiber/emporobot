import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const PRIVATE_ID = "a1000000-0000-4000-8000-000000000001";
const DEALER_ID = "a1000000-0000-4000-8000-000000000002";
const GOOGLE_ID = "a1000000-0000-4000-8000-000000000003";
const ADMIN_ID = "a1000000-0000-4000-8000-000000000004";
const OWNER_ID = "a1000000-0000-4000-8000-000000000005";
const KEPT_ID = "a1000000-0000-4000-8000-000000000006";

type ProfileRow = {
  display_name: string;
  seller_type: string;
  company_name: string | null;
  vat_id: string | null;
  country: string;
  locale: string;
  display_currency: string;
  role: string;
};

let db: PGlite;

beforeAll(async () => {
  db = await createMigratedDb();
  const sql = await readFile(repoPath("supabase/migrations/20261201180000_auth_profiles_trigger.sql"), "utf8");
  await db.exec("set role emporobot_migrator");
  try {
    await db.exec(sql);
  } finally {
    await db.exec("reset role");
  }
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

async function profile(id: string) {
  const result = await db.query<ProfileRow>(
    `select display_name, seller_type::text as seller_type, company_name, vat_id, country, locale,
            display_currency::text as display_currency, role::text as role
     from profiles where id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

async function roleCount(id: string) {
  const result = await db.query<{ n: string }>("select count(*)::text as n from user_roles where user_id = $1", [id]);
  return result.rows[0]?.n ?? "0";
}

test("the profile trigger is idempotent, security definer and does not read a role", async () => {
  const fn = await db.query<{ prosecdef: boolean; proconfig: string[] | null; def: string }>(
    `select p.prosecdef, p.proconfig, pg_get_functiondef(p.oid) as def
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = 'handle_new_user'`,
  );
  expect(fn.rows).toHaveLength(1);
  expect(fn.rows[0]?.prosecdef).toBe(true);
  expect(fn.rows[0]?.proconfig?.join(" ") ?? "").toContain("search_path=");
  const body = fn.rows[0]?.def.toLowerCase() ?? "";
  expect(body).toContain("on conflict (id) do nothing");
  expect(body).not.toMatch(/meta\s*->>\s*'role'/);
  expect(body).not.toContain("user_roles");

  const triggers = await db.query<{ n: string }>(
    "select count(*)::text as n from pg_trigger where tgname = 'on_auth_user_created' and not tgisinternal",
  );
  expect(triggers.rows[0]?.n).toBe("1");
});

test("a private registration stores the public account type and ignores a role claim", async () => {
  await scenario(async () => {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data)
       values ($1, 'ada@example.com', $2::jsonb)`,
      [
        PRIVATE_ID,
        JSON.stringify({
          account_type: "private",
          display_name: "Ada Lovelace",
          role: "admin",
          company_name: "Should stay empty",
          vat_id: "DE999",
          locale: "en",
          country: "AT",
          display_currency: "EUR",
        }),
      ],
    );
    expect(await profile(PRIVATE_ID)).toEqual({
      display_name: "Ada Lovelace",
      seller_type: "privat",
      company_name: null,
      vat_id: null,
      country: "AT",
      locale: "en",
      display_currency: "EUR",
      role: "user",
    });
    expect(await roleCount(PRIVATE_ID)).toBe("0");
  });
});

test("a business registration keeps the optional company and VAT number", async () => {
  await scenario(async () => {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data)
       values ($1, 'studio@example.com', $2::jsonb)`,
      [
        DEALER_ID,
        JSON.stringify({
          seller_type: "haendler",
          display_name: "Studio Klammergut",
          company_name: "  Klammergut  ",
          vat_id: " de 123 ",
          locale: "de",
        }),
      ],
    );
    expect(await profile(DEALER_ID)).toMatchObject({
      display_name: "Studio Klammergut",
      seller_type: "haendler",
      company_name: "Klammergut",
      vat_id: "DE123",
      country: "DE",
      locale: "de",
      display_currency: "EUR",
      role: "user",
    });
  });
});

test("a google sign-in without metadata still gets a private profile", async () => {
  await scenario(async () => {
    await db.query("insert into auth.users (id) values ($1)", [GOOGLE_ID]);
    expect(await profile(GOOGLE_ID)).toEqual({
      display_name: "Konto",
      seller_type: "privat",
      company_name: null,
      vat_id: null,
      country: "DE",
      locale: "de",
      display_currency: "EUR",
      role: "user",
    });
    expect(await roleCount(GOOGLE_ID)).toBe("0");
  });
});

test("raw_user_meta_data cannot grant admin or owner", async () => {
  await scenario(async () => {
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data)
       values ($1, 'admin@example.com', $2::jsonb), ($3, 'owner@example.com', $4::jsonb)`,
      [
        ADMIN_ID,
        JSON.stringify({ role: "admin", seller_type: "admin", account_type: "owner", display_name: "Admin" }),
        OWNER_ID,
        JSON.stringify({ role: "owner", account_type: "owner", display_name: "Owner" }),
      ],
    );
    expect((await profile(ADMIN_ID))?.role).toBe("user");
    expect((await profile(ADMIN_ID))?.seller_type).toBe("privat");
    expect((await profile(OWNER_ID))?.role).toBe("user");
    expect((await profile(OWNER_ID))?.seller_type).toBe("privat");
    expect(await roleCount(ADMIN_ID)).toBe("0");
    expect(await roleCount(OWNER_ID)).toBe("0");
  });
});

test("an existing profile is left untouched when the trigger runs again", async () => {
  await scenario(async () => {
    await db.exec("alter table public.profiles alter constraint profiles_id_fkey deferrable initially immediate");
    await db.exec("set constraints profiles_id_fkey deferred");
    await db.query(
      `insert into profiles (id, display_name, seller_type, company_name, country, locale, display_currency, role)
       values ($1, 'Unangetastet', 'haendler', 'Bleibt', 'FR', 'en', 'EUR', 'user')`,
      [KEPT_ID],
    );
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data)
       values ($1, 'neu@example.com', $2::jsonb)`,
      [KEPT_ID, JSON.stringify({ display_name: "Neu", seller_type: "privat", role: "admin", company_name: "Weg" })],
    );
    expect(await profile(KEPT_ID)).toMatchObject({
      display_name: "Unangetastet",
      seller_type: "haendler",
      company_name: "Bleibt",
      role: "user",
    });
  });
});
