import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb } from "./test-db";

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

async function asRole(role: "anon" | "authenticated") {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub', '', true)");
  await db.exec(`set local role ${role}`);
}

test("anon may insert into the waitlist and may not select, update or delete", async () => {
  await scenario(async () => {
    await asRole("anon");
    await db.query("insert into waitlist (email, locale) values ('ada@example.com', 'de')");
    await expectRejected(() => db.query("select email from waitlist"));
    await expectRejected(() => db.query("update waitlist set locale = 'en'"));
    await expectRejected(() => db.query("delete from waitlist"));

    await db.exec("reset role");
    const stored = await db.query<{ email: string; locale: string }>("select email, locale from waitlist");
    expect(stored.rows).toEqual([{ email: "ada@example.com", locale: "de" }]);
  });
});

test("authenticated may insert and may not select the waitlist", async () => {
  await scenario(async () => {
    await asRole("authenticated");
    await db.query("insert into waitlist (email, locale) values ('bea@example.com', 'en')");
    await expectRejected(() => db.query("select email from waitlist"));
  });
});
