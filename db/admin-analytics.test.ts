import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const OWNER = "88888888-8888-4888-8888-888888888888";
const PLAIN = "77777777-7777-4777-8777-777777777777";
const LEGACY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const ROTATE = "public.rotate_analytics_salt(date)";
const RECORD =
  "public.record_analytics_event(text,text,text,text,text,text,text,text,text,text,text,integer)";
const AGGREGATE = "public.aggregate_analytics(date)";
const PURGE = "public.purge_analytics()";

const MIGRATION = "supabase/migrations/20261130221232_admin_analytics.sql";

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

type RecordInput = {
  hash: string;
  event: string;
  path: string;
  referrer?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  country?: string | null;
  device?: string | null;
  locale?: string | null;
  term?: string | null;
};

async function record(input: RecordInput) {
  const row = await db.query<{ ok: boolean }>(
    `select public.record_analytics_event($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) as ok`,
    [
      input.hash,
      input.event,
      input.path,
      input.referrer ?? null,
      input.utmSource ?? null,
      input.utmMedium ?? null,
      input.utmCampaign ?? null,
      input.country ?? null,
      input.device ?? null,
      input.locale ?? null,
      input.term ?? null,
    ],
  );
  return row.rows[0]?.ok;
}

async function seedVisibleRows() {
  await db.query(
    `insert into analytics_salt (day, salt) values (current_date, 'seed-salt-value')`,
  );
  await db.query(
    `insert into analytics_events (day, visitor_hash, event, path, device)
     values (current_date, 'seed-hash', 'pageview', '/de', 'desktop')`,
  );
  await db.query(
    `insert into analytics_daily (day, dimension, value, pageviews, visitors)
     values (current_date, 'total', 'all', 4, 2)`,
  );
  await db.query(
    `insert into analytics_funnel_daily (day, funnel, step, visitors)
     values (current_date, 'waitlist', 'waitlist_view', 2)`,
  );
}

test("the migration names no person and stores no address columns", async () => {
  const text = await readFile(repoPath(MIGRATION), "utf8");
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  expect(text.toLowerCase()).not.toMatch(/password|api_key|service_role_key|sb_secret|pg_cron|cron\.schedule/);

  const tables = ["analytics_salt", "analytics_events", "analytics_daily", "analytics_funnel_daily"];
  for (const table of tables) {
    const columns = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = $1
       order by ordinal_position`,
      [table],
    );
    const names = columns.rows.map((row) => row.column_name);
    expect(names, table).not.toContain("ip");
    expect(names, table).not.toContain("email");
    expect(names, table).not.toContain("user_agent");
  }

  const events = await db.query<{ column_name: string }>(
    `select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'analytics_events'
     order by ordinal_position`,
  );
  expect(events.rows.map((row) => row.column_name)).toEqual([
    "id",
    "day",
    "ts",
    "visitor_hash",
    "event",
    "path",
    "referrer_host",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "country",
    "device",
    "locale",
    "search_term",
    "result_count",
  ]);

  const indexes = await db.query<{ indexname: string }>(
    `select indexname from pg_indexes
     where schemaname = 'public' and tablename = 'analytics_events'
     order by indexname`,
  );
  expect(indexes.rows.map((row) => row.indexname)).toEqual([
    "analytics_events_day_idx",
    "analytics_events_day_visitor_hash_idx",
    "analytics_events_pkey",
    "analytics_events_ts_idx",
  ]);

  const functions = await db.query<{ proname: string; prosecdef: boolean; config: string | null }>(
    `select p.proname, p.prosecdef, p.proconfig::text as config
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in (
         'rotate_analytics_salt',
         'record_analytics_event',
         'aggregate_analytics',
         'purge_analytics'
       )
     order by p.proname`,
  );
  expect(functions.rows.map((row) => row.proname)).toEqual([
    "aggregate_analytics",
    "purge_analytics",
    "record_analytics_event",
    "rotate_analytics_salt",
  ]);
  for (const row of functions.rows) {
    expect(row.prosecdef, row.proname).toBe(true);
    expect(row.config ?? "", row.proname).toContain("search_path=");
  }
});

test("anon, a plain user, and an admin at aal1 see nothing and cannot write", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await insertUser(LEGACY, "Legacy", "admin");
    await grantRole(OWNER, "owner");
    await seedVisibleRows();

    await asRole("anon");
    await expectRejected(() => db.query("select day from analytics_salt"));
    await expectRejected(() => db.query("select id from analytics_events"));
    await expectRejected(() => db.query("select day from analytics_daily"));
    await expectRejected(() => db.query("select day from analytics_funnel_daily"));

    const readers: { userId: string; aal?: "aal1" | "aal2" }[] = [
      { userId: PLAIN, aal: "aal2" },
      { userId: OWNER, aal: "aal1" },
      { userId: LEGACY, aal: "aal1" },
      { userId: PLAIN },
    ];
    for (const reader of readers) {
      await asRole("authenticated", reader.userId, reader.aal);
      await expectRejected(() => db.query("select day from analytics_salt"));
      await expectRejected(() => db.query("select id from analytics_events"));
      const daily = await db.query("select day from analytics_daily");
      const funnel = await db.query("select day from analytics_funnel_daily");
      expect(daily.rows).toEqual([]);
      expect(funnel.rows).toEqual([]);
      await expectRejected(() =>
        db.query(
          `insert into analytics_daily (day, dimension, value) values (current_date, 'total', 'x')`,
        ),
      );
      await expectRejected(() => db.query("update analytics_daily set pageviews = 0"));
      await expectRejected(() => db.query("delete from analytics_daily"));
      await expectRejected(() =>
        db.query(
          `insert into analytics_funnel_daily (day, funnel, step)
           values (current_date, 'waitlist', 'waitlist_view')`,
        ),
      );
      await expectRejected(() => db.query("update analytics_funnel_daily set visitors = 0"));
      await expectRejected(() => db.query("delete from analytics_funnel_daily"));
      await expectRejected(() =>
        db.query(`insert into analytics_salt (day, salt) values (current_date, 'nope')`),
      );
      await expectRejected(() =>
        db.query(
          `insert into analytics_events (visitor_hash, event, path, device)
           values ('nope', 'pageview', '/de', 'desktop')`,
        ),
      );
    }

    await db.exec("reset role");
    const daily = await db.query<{ pageviews: number }>(
      "select pageviews from analytics_daily where dimension = 'total'",
    );
    expect(daily.rows).toEqual([{ pageviews: 4 }]);
  });
});

test("an admin at aal2 reads aggregates only and cannot write anywhere", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(LEGACY, "Legacy", "admin");
    await grantRole(OWNER, "owner");
    await seedVisibleRows();

    for (const userId of [OWNER, LEGACY]) {
      await asRole("authenticated", userId, "aal2");
      await expectRejected(() => db.query("select salt from analytics_salt"));
      await expectRejected(() => db.query("select visitor_hash from analytics_events"));

      const daily = await db.query<{ dimension: string; value: string; pageviews: number }>(
        "select dimension, value, pageviews from analytics_daily",
      );
      expect(daily.rows).toEqual([{ dimension: "total", value: "all", pageviews: 4 }]);
      const funnel = await db.query<{ funnel: string; step: string; visitors: number }>(
        "select funnel, step, visitors from analytics_funnel_daily",
      );
      expect(funnel.rows).toEqual([{ funnel: "waitlist", step: "waitlist_view", visitors: 2 }]);

      await expectRejected(() =>
        db.query("update analytics_daily set pageviews = 9 where dimension = 'total'"),
      );
      await expectRejected(() => db.query("delete from analytics_daily"));
      await expectRejected(() =>
        db.query(
          `insert into analytics_daily (day, dimension, value, pageviews, visitors)
           values (current_date, 'path', '/de', 1, 1)`,
        ),
      );
      await expectRejected(() => db.query("update analytics_funnel_daily set visitors = 9"));
      await expectRejected(() => db.query("delete from analytics_funnel_daily"));
      await expectRejected(() =>
        db.query(
          `insert into analytics_funnel_daily (day, funnel, step, visitors)
           values (current_date, 'listing', 'listing_view', 1)`,
        ),
      );
      await expectRejected(() => db.query("delete from analytics_salt"));
      await expectRejected(() => db.query("delete from analytics_events"));
    }

    await db.exec("reset role");
    const daily = await db.query<{ pageviews: number }>(
      "select pageviews from analytics_daily where dimension = 'total'",
    );
    expect(daily.rows).toEqual([{ pageviews: 4 }]);
    const salts = await db.query("select day from analytics_salt");
    expect(salts.rows).toHaveLength(1);
  });
});

test("anon and authenticated cannot call the analytics functions", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await grantRole(OWNER, "owner");

    const calls = [
      () => db.query("select public.rotate_analytics_salt()"),
      () => db.query("select public.record_analytics_event('h', 'pageview', '/de')"),
      () => db.query("select public.aggregate_analytics(current_date)"),
      () => db.query("select public.purge_analytics()"),
    ];

    for (const act of [
      () => asRole("anon"),
      () => asRole("authenticated", OWNER, "aal1"),
      () => asRole("authenticated", OWNER, "aal2"),
    ]) {
      await act();
      for (const call of calls) await expectRejected(call);
    }
  });
});

test("rotate_analytics_salt creates today's salt, drops yesterday, and keeps the salt", async () => {
  await scenario(async () => {
    await db.query(
      `insert into analytics_salt (day, salt) values (current_date - 1, 'yesterday-salt')`,
    );
    await asDbRole("service_role");

    const first = await db.query<{ salt: string }>("select public.rotate_analytics_salt() as salt");
    const created = first.rows[0]?.salt ?? "";
    expect(created).toMatch(/^[0-9a-f]{64}$/);

    const second = await db.query<{ salt: string }>("select public.rotate_analytics_salt() as salt");
    expect(second.rows[0]?.salt).toBe(created);

    await db.exec("reset role");
    await db.query(
      `insert into analytics_salt (day, salt) values (current_date - 1, 'yesterday-again')`,
    );
    await asDbRole("service_role");
    const third = await db.query<{ salt: string }>(
      "select public.rotate_analytics_salt(current_date) as salt",
    );
    expect(third.rows[0]?.salt).toBe(created);

    await db.exec("reset role");
    const left = await db.query<{ day: string; salt: string }>(
      "select day::text as day, salt from analytics_salt order by day",
    );
    const today = await db.query<{ day: string }>("select current_date::text as day");
    expect(left.rows).toEqual([{ day: today.rows[0]?.day, salt: created }]);
  });
});

test("record_analytics_event stores rows and normalizes search terms", async () => {
  await scenario(async () => {
    await asDbRole("service_role");
    expect(
      await record({
        hash: "  hash-rich  ",
        event: "pageview",
        path: "  /de  ",
        referrer: " Example.COM ",
        utmSource: " Google ",
        utmMedium: " cpc ",
        utmCampaign: " spring ",
        country: " de ",
        device: "desktop",
        locale: " de ",
        term: "  Roboter   Arm  ",
      }),
    ).toBe(true);

    const rich = await db.query<{
      visitor_hash: string;
      event: string;
      path: string;
      referrer_host: string;
      utm_source: string;
      utm_medium: string;
      utm_campaign: string;
      country: string;
      device: string;
      locale: string;
      search_term: string;
      day: string;
    }>(
      `select visitor_hash, event, path, referrer_host, utm_source, utm_medium, utm_campaign,
              country, device, locale, search_term, day::text as day
       from analytics_events
       where visitor_hash = 'hash-rich'`,
    );
    const today = await db.query<{ day: string }>("select current_date::text as day");
    expect(rich.rows).toEqual([
      {
        visitor_hash: "hash-rich",
        event: "pageview",
        path: "/de",
        referrer_host: "Example.COM",
        utm_source: "Google",
        utm_medium: "cpc",
        utm_campaign: "spring",
        country: "DE",
        device: "desktop",
        locale: "de",
        search_term: "roboter arm",
        day: today.rows[0]?.day,
      },
    ]);

    expect(await record({ hash: "hash-mail", event: "search", path: "/de", term: "User@Example.com", device: "desktop" })).toBe(true);
    expect(await record({ hash: "hash-digits", event: "search", path: "/de", term: "auftrag 12345", device: "mobile" })).toBe(true);
    expect(await record({ hash: "hash-four", event: "search", path: "/de", term: "raum 1234", device: "tablet" })).toBe(true);
    expect(await record({ hash: "hash-long", event: "search", path: "/de", term: "a".repeat(60), device: "unknown" })).toBe(true);
    expect(
      await record({
        hash: "hash-tail",
        event: "search",
        path: "/de",
        term: `${"b".repeat(45)}@mail.com`,
        device: "desktop",
      }),
    ).toBe(true);
    expect(await record({ hash: "hash-blank", event: "search", path: "/de", term: "   ", device: "desktop" })).toBe(true);
    expect(await record({ hash: "hash-spaced", event: "search", path: "/de", term: "12 345 extra", device: "desktop" })).toBe(true);
    expect(await record({ hash: "hash-country", event: "pageview", path: "/de", country: "deu", device: "" })).toBe(true);
    expect(await record({ hash: "hash-default", event: "pageview", path: "/en" })).toBe(true);

    await db.exec("reset role");
    const terms = await db.query<{ visitor_hash: string; search_term: string | null; country: string | null; device: string }>(
      `select visitor_hash, search_term, country, device
       from analytics_events
       where visitor_hash <> 'hash-rich'
       order by visitor_hash`,
    );
    expect(terms.rows).toEqual([
      { visitor_hash: "hash-blank", search_term: null, country: null, device: "desktop" },
      { visitor_hash: "hash-country", search_term: null, country: null, device: "unknown" },
      { visitor_hash: "hash-default", search_term: null, country: null, device: "unknown" },
      { visitor_hash: "hash-digits", search_term: null, country: null, device: "mobile" },
      { visitor_hash: "hash-four", search_term: "raum 1234", country: null, device: "tablet" },
      { visitor_hash: "hash-long", search_term: "a".repeat(50), country: null, device: "unknown" },
      { visitor_hash: "hash-mail", search_term: null, country: null, device: "desktop" },
      { visitor_hash: "hash-spaced", search_term: null, country: null, device: "desktop" },
      { visitor_hash: "hash-tail", search_term: null, country: null, device: "desktop" },
    ]);

    await expectRejected(() => record({ hash: "   ", event: "pageview", path: "/de", device: "desktop" }));
    await expectRejected(() => record({ hash: "hash-empty", event: "pageview", path: "   ", device: "desktop" }));
    await expectRejected(() => record({ hash: "hash-bad", event: "click", path: "/de", device: "desktop" }));
  });
});

test("record_analytics_event blocks the 301st event for the same hash and day", async () => {
  await scenario(async () => {
    await asDbRole("service_role");
    const filled = await db.query<{ all_ok: boolean; n: number }>(
      `select bool_and(public.record_analytics_event('cap-hash', 'pageview', '/de')) as all_ok,
              count(*)::int as n
       from generate_series(1, 300)`,
    );
    expect(filled.rows[0]).toEqual({ all_ok: true, n: 300 });

    const blocked = await db.query<{ ok: boolean }>(
      "select public.record_analytics_event('cap-hash', 'search', '/de', null, null, null, null, null, 'desktop', 'de', 'roboter') as ok",
    );
    expect(blocked.rows[0]?.ok).toBe(false);

    const other = await db.query<{ ok: boolean }>(
      "select public.record_analytics_event('other-hash', 'pageview', '/de') as ok",
    );
    expect(other.rows[0]?.ok).toBe(true);

    await db.exec("reset role");
    await db.query(
      `insert into analytics_events (day, ts, visitor_hash, event, path, device)
       select current_date - 1, now() - interval '1 day', 'y-hash', 'pageview', '/alt', 'desktop'
       from generate_series(1, 300)`,
    );
    await db.query(
      `insert into analytics_events (day, ts, visitor_hash, event, path, device)
       select current_date, now(), 'full-hash', 'pageview', '/voll', 'desktop'
       from generate_series(1, 300)`,
    );

    await asDbRole("service_role");
    const yesterday = await db.query<{ ok: boolean }>(
      "select public.record_analytics_event('y-hash', 'pageview', '/heute') as ok",
    );
    expect(yesterday.rows[0]?.ok).toBe(true);
    const full = await db.query<{ ok: boolean }>(
      "select public.record_analytics_event('full-hash', 'pageview', '/heute') as ok",
    );
    expect(full.rows[0]?.ok).toBe(false);

    await db.exec("reset role");
    const counts = await db.query<{ visitor_hash: string; n: number }>(
      `select visitor_hash, count(*)::int as n
       from analytics_events
       where visitor_hash in ('cap-hash', 'full-hash', 'y-hash', 'other-hash')
       group by visitor_hash
       order by visitor_hash`,
    );
    expect(counts.rows).toEqual([
      { visitor_hash: "cap-hash", n: 300 },
      { visitor_hash: "full-hash", n: 300 },
      { visitor_hash: "other-hash", n: 1 },
      { visitor_hash: "y-hash", n: 301 },
    ]);
  });
});

test("aggregate_analytics builds daily totals and funnels and is idempotent", async () => {
  await scenario(async () => {
    await asDbRole("service_role");
    const page = {
      event: "pageview",
      device: "desktop",
      country: "DE",
      locale: "de",
      referrer: "example.com",
      utmSource: "google",
      utmMedium: "cpc",
      utmCampaign: "spring",
    } as const;

    expect(await record({ ...page, hash: "h1", path: "/de" })).toBe(true);
    expect(await record({ ...page, hash: "h1", path: "/de" })).toBe(true);
    expect(await record({ ...page, hash: "h1", path: "/en" })).toBe(true);
    expect(
      await record({
        hash: "h2",
        event: "pageview",
        path: "/de",
        device: "mobile",
        country: "DE",
        locale: "de",
      }),
    ).toBe(true);
    expect(await record({ hash: "h1", event: "search", path: "/de", term: "  Roboter   Arm  ", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h2", event: "search", path: "/de", term: "roboter arm", device: "mobile" })).toBe(true);
    expect(await record({ hash: "h1", event: "search", path: "/de", term: "einmal", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h1", event: "waitlist_view", path: "/de/warte", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h1", event: "waitlist_view", path: "/de/warte", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h2", event: "waitlist_view", path: "/de/warte", device: "mobile" })).toBe(true);
    expect(await record({ hash: "h1", event: "waitlist_submit", path: "/de/warte", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h1", event: "listing_view", path: "/de/inserat", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h2", event: "listing_view", path: "/de/inserat", device: "mobile" })).toBe(true);
    expect(await record({ hash: "h1", event: "listing_create_start", path: "/de/neu", device: "desktop" })).toBe(true);
    expect(await record({ hash: "h1", event: "listing_published", path: "/de/neu", device: "desktop" })).toBe(true);

    await db.query(
      `insert into analytics_events (day, ts, visitor_hash, event, path, device)
       values (current_date - 1, now() - interval '1 day', 'old-hash', 'pageview', '/gestern', 'tablet')`,
    );

    await db.query("select public.aggregate_analytics(current_date)");
    await db.query("select public.aggregate_analytics(current_date)");

    await db.exec("reset role");
    const daily = await db.query<{
      dimension: string;
      value: string;
      pageviews: number;
      visitors: number;
    }>(
      `select dimension, value, pageviews, visitors
       from analytics_daily
       where day = current_date
       order by dimension, value`,
    );
    expect(daily.rows).toEqual([
      { dimension: "country", value: "DE", pageviews: 4, visitors: 2 },
      { dimension: "device", value: "desktop", pageviews: 3, visitors: 1 },
      { dimension: "device", value: "mobile", pageviews: 1, visitors: 1 },
      { dimension: "locale", value: "de", pageviews: 4, visitors: 2 },
      { dimension: "path", value: "/de", pageviews: 3, visitors: 2 },
      { dimension: "path", value: "/en", pageviews: 1, visitors: 1 },
      { dimension: "referrer_host", value: "(direct)", pageviews: 1, visitors: 1 },
      { dimension: "referrer_host", value: "example.com", pageviews: 3, visitors: 1 },
      { dimension: "search_term", value: "roboter arm", pageviews: 2, visitors: 2 },
      { dimension: "total", value: "all", pageviews: 4, visitors: 2 },
      { dimension: "utm_campaign", value: "spring", pageviews: 3, visitors: 1 },
      { dimension: "utm_combo", value: "google\u001fcpc\u001fspring", pageviews: 3, visitors: 1 },
      { dimension: "utm_medium", value: "cpc", pageviews: 3, visitors: 1 },
      { dimension: "utm_source", value: "google", pageviews: 3, visitors: 1 },
    ]);
    expect(daily.rows.some((row) => row.value === "einmal")).toBe(false);

    const funnels = await db.query<{ funnel: string; step: string; visitors: number }>(
      `select funnel, step, visitors
       from analytics_funnel_daily
       where day = current_date
       order by funnel, step`,
    );
    expect(funnels.rows).toEqual([
      { funnel: "inquiry", step: "listing_view", visitors: 2 },
      { funnel: "listing", step: "listing_create_start", visitors: 1 },
      { funnel: "listing", step: "listing_published", visitors: 1 },
      { funnel: "listing", step: "listing_view", visitors: 2 },
      { funnel: "waitlist", step: "waitlist_submit", visitors: 1 },
      { funnel: "waitlist", step: "waitlist_view", visitors: 2 },
    ]);

    await asDbRole("service_role");
    await db.query("select public.aggregate_analytics(current_date - 1)");
    expect(await record({ hash: "h1", event: "pageview", path: "/de", device: "desktop", country: "DE", locale: "de" })).toBe(true);
    await db.query("select public.aggregate_analytics(current_date)");

    await db.exec("reset role");
    const recomputed = await db.query<{ pageviews: number; visitors: number }>(
      `select pageviews, visitors from analytics_daily
       where day = current_date and dimension = 'total'`,
    );
    expect(recomputed.rows).toEqual([{ pageviews: 5, visitors: 2 }]);
    const yesterday = await db.query<{ value: string; pageviews: number }>(
      `select value, pageviews from analytics_daily
       where day = current_date - 1
       order by dimension, value`,
    );
    expect(yesterday.rows).toEqual([
      { value: "tablet", pageviews: 1 },
      { value: "/gestern", pageviews: 1 },
      { value: "(direct)", pageviews: 1 },
      { value: "all", pageviews: 1 },
    ]);
    const search = await db.query<{ pageviews: number }>(
      `select pageviews from analytics_daily
       where day = current_date and dimension = 'search_term'`,
    );
    expect(search.rows).toEqual([{ pageviews: 2 }]);
  });
});

test("purge_analytics drops old raw data, salts, and aggregates and keeps the rest", async () => {
  await scenario(async () => {
    await db.query(
      `insert into analytics_events (day, ts, visitor_hash, event, path, device)
       values
         (current_date, now(), 'h', 'pageview', '/fresh', 'desktop'),
         (current_date, now() - interval '48 hours', 'h', 'pageview', '/boundary', 'desktop'),
         (current_date, now() - interval '48 hours' - interval '1 second', 'h', 'pageview', '/old', 'desktop')`,
    );
    await db.query(
      `insert into analytics_salt (day, salt) values
         (current_date, 'kept-salt'),
         (current_date - 1, 'old-salt')`,
    );
    await db.query(
      `insert into analytics_daily (day, dimension, value, pageviews, visitors)
       values
         (current_date, 'total', 'all', 1, 1),
         ((current_date - interval '24 months')::date, 'total', 'all', 1, 1),
         (((current_date - interval '24 months')::date - 1), 'total', 'all', 9, 9)`,
    );
    await db.query(
      `insert into analytics_funnel_daily (day, funnel, step, visitors)
       values
         (current_date, 'waitlist', 'waitlist_view', 1),
         ((current_date - interval '24 months')::date, 'listing', 'listing_view', 1),
         (((current_date - interval '24 months')::date - 1), 'waitlist', 'waitlist_submit', 4)`,
    );

    await asDbRole("service_role");
    const purged = await db.query<{ removed: { events: number; salts: number; daily: number; funnels: number } }>(
      "select public.purge_analytics() as removed",
    );
    expect(purged.rows[0]?.removed).toEqual({ events: 1, salts: 1, daily: 1, funnels: 1 });

    await db.exec("reset role");
    const events = await db.query<{ path: string }>("select path from analytics_events order by path");
    expect(events.rows).toEqual([{ path: "/boundary" }, { path: "/fresh" }]);
    const salts = await db.query<{ salt: string }>("select salt from analytics_salt order by salt");
    expect(salts.rows).toEqual([{ salt: "kept-salt" }]);

    const bounds = await db.query<{ today: string; boundary: string }>(
      `select current_date::text as today,
              (current_date - interval '24 months')::date::text as boundary`,
    );
    const daily = await db.query<{ day: string }>("select day::text as day from analytics_daily order by day");
    const funnels = await db.query<{ day: string }>(
      "select day::text as day from analytics_funnel_daily order by day",
    );
    expect(daily.rows.map((row) => row.day)).toEqual([
      bounds.rows[0]?.boundary,
      bounds.rows[0]?.today,
    ]);
    expect(funnels.rows.map((row) => row.day)).toEqual([
      bounds.rows[0]?.boundary,
      bounds.rows[0]?.today,
    ]);
  });
});

test("checks reject empty salt, unknown values, long search terms, and negative counts", async () => {
  await scenario(async () => {
    await expectRejected(() => db.query(`insert into analytics_salt (day, salt) values (current_date, '   ')`));
    await expectRejected(() =>
      db.query(
        `insert into analytics_events (day, visitor_hash, event, path, device)
         values (current_date, 'h', 'click', '/de', 'desktop')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_events (day, visitor_hash, event, path, device)
         values (current_date, 'h', 'pageview', '   ', 'desktop')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_events (day, visitor_hash, event, path, device, country)
         values (current_date, 'h', 'pageview', '/de', 'phone', 'DE')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_events (day, visitor_hash, event, path, device, country)
         values (current_date, 'h', 'pageview', '/de', 'desktop', 'de')`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_events (day, visitor_hash, event, path, device, search_term)
         values (current_date, 'h', 'search', '/de', 'desktop', $1)`,
        ["x".repeat(51)],
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_daily (day, dimension, value, pageviews)
         values (current_date, 'browser', 'chrome', 1)`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_daily (day, dimension, value, pageviews)
         values (current_date, 'total', 'all', -1)`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_funnel_daily (day, funnel, step, visitors)
         values (current_date, 'waitlist', 'listing_view', 1)`,
      ),
    );
    await expectRejected(() =>
      db.query(
        `insert into analytics_funnel_daily (day, funnel, step, visitors)
         values (current_date, 'listing', 'listing_view', -1)`,
      ),
    );

    const stored = await db.query<{ device: string; country: string | null }>(
      `insert into analytics_events (day, visitor_hash, event, path, device, country, search_term)
       values (current_date, 'h', 'search', '/de', 'unknown', null, 'roboter')
       returning device, country`,
    );
    expect(stored.rows).toEqual([{ device: "unknown", country: null }]);
  });
});

test("analytics grants stay closed for clients and open for service_role", async () => {
  const privileges = await db.query<{
    anon_salt: boolean;
    auth_salt: boolean;
    auth_salt_insert: boolean;
    anon_events: boolean;
    auth_events: boolean;
    anon_daily: boolean;
    auth_daily: boolean;
    auth_daily_insert: boolean;
    auth_daily_update: boolean;
    auth_daily_delete: boolean;
    anon_funnel: boolean;
    auth_funnel: boolean;
    auth_funnel_insert: boolean;
    service_salt_select: boolean;
    service_events_insert: boolean;
    service_daily_delete: boolean;
    service_funnel_update: boolean;
    public_rotate: boolean;
    anon_rotate: boolean;
    auth_rotate: boolean;
    service_rotate: boolean;
    owner_rotate: boolean;
    public_record: boolean;
    anon_record: boolean;
    auth_record: boolean;
    service_record: boolean;
    owner_record: boolean;
    public_aggregate: boolean;
    anon_aggregate: boolean;
    auth_aggregate: boolean;
    service_aggregate: boolean;
    owner_aggregate: boolean;
    public_purge: boolean;
    anon_purge: boolean;
    auth_purge: boolean;
    service_purge: boolean;
    owner_purge: boolean;
  }>(
    `select
       has_table_privilege('anon', 'public.analytics_salt', 'SELECT') as anon_salt,
       has_table_privilege('authenticated', 'public.analytics_salt', 'SELECT') as auth_salt,
       has_table_privilege('authenticated', 'public.analytics_salt', 'INSERT') as auth_salt_insert,
       has_table_privilege('anon', 'public.analytics_events', 'SELECT') as anon_events,
       has_table_privilege('authenticated', 'public.analytics_events', 'SELECT') as auth_events,
       has_table_privilege('anon', 'public.analytics_daily', 'SELECT') as anon_daily,
       has_table_privilege('authenticated', 'public.analytics_daily', 'SELECT') as auth_daily,
       has_table_privilege('authenticated', 'public.analytics_daily', 'INSERT') as auth_daily_insert,
       has_table_privilege('authenticated', 'public.analytics_daily', 'UPDATE') as auth_daily_update,
       has_table_privilege('authenticated', 'public.analytics_daily', 'DELETE') as auth_daily_delete,
       has_table_privilege('anon', 'public.analytics_funnel_daily', 'SELECT') as anon_funnel,
       has_table_privilege('authenticated', 'public.analytics_funnel_daily', 'SELECT') as auth_funnel,
       has_table_privilege('authenticated', 'public.analytics_funnel_daily', 'INSERT') as auth_funnel_insert,
       has_table_privilege('service_role', 'public.analytics_salt', 'SELECT') as service_salt_select,
       has_table_privilege('service_role', 'public.analytics_events', 'INSERT') as service_events_insert,
       has_table_privilege('service_role', 'public.analytics_daily', 'DELETE') as service_daily_delete,
       has_table_privilege('service_role', 'public.analytics_funnel_daily', 'UPDATE') as service_funnel_update,
       has_function_privilege('public', '${ROTATE}', 'EXECUTE') as public_rotate,
       has_function_privilege('anon', '${ROTATE}', 'EXECUTE') as anon_rotate,
       has_function_privilege('authenticated', '${ROTATE}', 'EXECUTE') as auth_rotate,
       has_function_privilege('service_role', '${ROTATE}', 'EXECUTE') as service_rotate,
       has_function_privilege('emporobot_migrator', '${ROTATE}', 'EXECUTE') as owner_rotate,
       has_function_privilege('public', '${RECORD}', 'EXECUTE') as public_record,
       has_function_privilege('anon', '${RECORD}', 'EXECUTE') as anon_record,
       has_function_privilege('authenticated', '${RECORD}', 'EXECUTE') as auth_record,
       has_function_privilege('service_role', '${RECORD}', 'EXECUTE') as service_record,
       has_function_privilege('emporobot_migrator', '${RECORD}', 'EXECUTE') as owner_record,
       has_function_privilege('public', '${AGGREGATE}', 'EXECUTE') as public_aggregate,
       has_function_privilege('anon', '${AGGREGATE}', 'EXECUTE') as anon_aggregate,
       has_function_privilege('authenticated', '${AGGREGATE}', 'EXECUTE') as auth_aggregate,
       has_function_privilege('service_role', '${AGGREGATE}', 'EXECUTE') as service_aggregate,
       has_function_privilege('emporobot_migrator', '${AGGREGATE}', 'EXECUTE') as owner_aggregate,
       has_function_privilege('public', '${PURGE}', 'EXECUTE') as public_purge,
       has_function_privilege('anon', '${PURGE}', 'EXECUTE') as anon_purge,
       has_function_privilege('authenticated', '${PURGE}', 'EXECUTE') as auth_purge,
       has_function_privilege('service_role', '${PURGE}', 'EXECUTE') as service_purge,
       has_function_privilege('emporobot_migrator', '${PURGE}', 'EXECUTE') as owner_purge`,
  );
  expect(privileges.rows[0]).toEqual({
    anon_salt: false,
    auth_salt: false,
    auth_salt_insert: false,
    anon_events: false,
    auth_events: false,
    anon_daily: false,
    auth_daily: true,
    auth_daily_insert: false,
    auth_daily_update: false,
    auth_daily_delete: false,
    anon_funnel: false,
    auth_funnel: true,
    auth_funnel_insert: false,
    service_salt_select: true,
    service_events_insert: true,
    service_daily_delete: true,
    service_funnel_update: true,
    public_rotate: false,
    anon_rotate: false,
    auth_rotate: false,
    service_rotate: true,
    owner_rotate: true,
    public_record: false,
    anon_record: false,
    auth_record: false,
    service_record: true,
    owner_record: true,
    public_aggregate: false,
    anon_aggregate: false,
    auth_aggregate: false,
    service_aggregate: true,
    owner_aggregate: true,
    public_purge: false,
    anon_purge: false,
    auth_purge: false,
    service_purge: true,
    owner_purge: true,
  });

  const policies = await db.query<{ tablename: string; policyname: string; cmd: string; qual: string }>(
    `select tablename, policyname, cmd, qual
     from pg_policies
     where schemaname = 'public' and tablename like 'analytics_%'
     order by tablename`,
  );
  expect(policies.rows).toEqual([
    {
      tablename: "analytics_daily",
      policyname: "analytics_daily_select",
      cmd: "SELECT",
      qual: "is_admin()",
    },
    {
      tablename: "analytics_event_daily",
      policyname: "analytics_event_daily_select",
      cmd: "SELECT",
      qual: "is_admin()",
    },
    {
      tablename: "analytics_event_path_daily",
      policyname: "analytics_event_path_daily_select",
      cmd: "SELECT",
      qual: "is_admin()",
    },
    {
      tablename: "analytics_funnel_daily",
      policyname: "analytics_funnel_daily_select",
      cmd: "SELECT",
      qual: "is_admin()",
    },
    {
      tablename: "analytics_search_daily",
      policyname: "analytics_search_daily_select",
      cmd: "SELECT",
      qual: "is_admin()",
    },
  ]);
});
