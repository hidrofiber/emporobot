import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createMigratedDb, repoPath } from "./test-db";

const OWNER = "88888888-8888-4888-8888-888888888888";
const PLAIN = "77777777-7777-4777-8777-777777777777";
const MIGRATION = "supabase/migrations/20261205100000_admin_analytics_v2.sql";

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

async function asDbRole(role: "service_role") {
  await db.exec("reset role");
  await db.exec(`set local role ${role}`);
}

async function insertUser(id: string, name: string) {
  await db.query("insert into auth.users (id) values ($1)", [id]);
  await db.query(
    `insert into profiles (id, display_name, seller_type, country, locale, display_currency, role)
     values ($1, $2, 'privat', 'DE', 'de', 'EUR', 'user')
     on conflict (id) do update set display_name = excluded.display_name`,
    [id, name],
  );
}

test("the v2 migration names no person and adds no address columns", async () => {
  const text = await readFile(repoPath(MIGRATION), "utf8");
  expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  expect(text.toLowerCase()).not.toMatch(/password|api_key|service_role_key|sb_secret|pg_cron|cron\.schedule/);
  expect(text).not.toMatch(/Geschäftsführ/);
  expect(text).toMatch(/function public\.admin_analytics_live\(\)[\s\S]*?set search_path = ''/);
  expect(text).toMatch(/function public\.admin_analytics_refresh\(\)[\s\S]*?set search_path = ''/);
  expect(text).not.toMatch(/function public\.admin_analytics_(?:live|refresh)\(\)[\s\S]*?set search_path = public/);

  const config = await db.query<{ proname: string; config: string | null }>(
    `select p.proname, p.proconfig::text as config
     from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('admin_analytics_live', 'admin_analytics_refresh')
     order by p.proname`,
  );
  expect(config.rows.map((row) => row.proname)).toEqual(["admin_analytics_live", "admin_analytics_refresh"]);
  for (const row of config.rows) {
    expect(row.config ?? "", row.proname).toContain("search_path=");
    expect(row.config ?? "", row.proname).not.toContain("search_path=public");
  }

  for (const table of ["analytics_event_daily", "analytics_search_daily", "analytics_event_path_daily"]) {
    const columns = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = $1`,
      [table],
    );
    const names = columns.rows.map((row) => row.column_name);
    expect(names, table).not.toContain("ip");
    expect(names, table).not.toContain("email");
    expect(names, table).not.toContain("visitor_hash");
    expect(names, table).not.toContain("user_agent");
  }
});

test("new events fit the check and dsa_report_submit stays rejected", async () => {
  await scenario(async () => {
    await asDbRole("service_role");
    const inquiry = await db.query<{ ok: boolean }>(
      `select public.record_analytics_event(
         'inq-hash', 'inquiry_submit', '/de/angebot/robot/', null, null, null, null, 'DE', 'desktop', 'de', null, null
       ) as ok`,
    );
    const zero = await db.query<{ ok: boolean }>(
      `select public.record_analytics_event(
         'zero-hash', 'zero_result_search', '/de/suche/', null, null, null, null, null, 'mobile', 'de', 'keine treffer', 0
       ) as ok`,
    );
    expect(inquiry.rows[0]?.ok).toBe(true);
    expect(zero.rows[0]?.ok).toBe(true);

    await db.exec("reset role");
    await expectRejected(() =>
      db.query(
        `insert into analytics_events (day, visitor_hash, event, path, device)
         values (current_date, 'h', 'dsa_report_submit', '/de/angebot/robot/', 'desktop')`,
      ),
    );
    const stored = await db.query<{ event: string; result_count: number | null }>(
      `select event, result_count from analytics_events where visitor_hash in ('inq-hash', 'zero-hash') order by event`,
    );
    expect(stored.rows).toEqual([
      { event: "inquiry_submit", result_count: null },
      { event: "zero_result_search", result_count: 0 },
    ]);
  });
});

test("aggregate_analytics fills event, search and path dailies and stays idempotent", async () => {
  await scenario(async () => {
    await asDbRole("service_role");
    for (const hash of ["s1", "s2"]) {
      expect(
        (
          await db.query<{ ok: boolean }>(
            `select public.record_analytics_event(
               $1, 'search', '/de/suche/', null, null, null, null, 'DE', 'desktop', 'de', 'kuka', 0
             ) as ok`,
            [hash],
          )
        ).rows[0]?.ok,
      ).toBe(true);
    }
    expect(
      (
        await db.query<{ ok: boolean }>(
          `select public.record_analytics_event(
             's1', 'search', '/de/suche/', null, null, null, null, 'DE', 'desktop', 'de', 'kuka', 4
           ) as ok`,
        )
      ).rows[0]?.ok,
    ).toBe(true);
    expect(
      (
        await db.query<{ ok: boolean }>(
          `select public.record_analytics_event(
             's1', 'inquiry_submit', '/de/angebot/kuka/', null, null, null, null, 'DE', 'desktop', 'de', null, null
           ) as ok`,
        )
      ).rows[0]?.ok,
    ).toBe(true);
    expect(
      (
        await db.query<{ ok: boolean }>(
          `select public.record_analytics_event(
             's2', 'listing_view', '/de/angebot/kuka/', null, null, null, null, 'DE', 'mobile', 'de', null, null
           ) as ok`,
        )
      ).rows[0]?.ok,
    ).toBe(true);

    await db.query("select public.aggregate_analytics(current_date)");
    await db.query("select public.aggregate_analytics(current_date)");
    await db.exec("reset role");

    const events = await db.query<{ event: string; events: number; visitors: number }>(
      `select event, events, visitors from analytics_event_daily
       where day = current_date order by event`,
    );
    expect(events.rows).toEqual([
      { event: "inquiry_submit", events: 1, visitors: 1 },
      { event: "listing_view", events: 1, visitors: 1 },
      { event: "search", events: 3, visitors: 2 },
    ]);

    const search = await db.query<{
      term: string;
      searches: number;
      visitors: number;
      result_sum: number;
      measured: number;
      zero_searches: number;
    }>(
      `select term, searches, visitors, result_sum, measured, zero_searches
       from analytics_search_daily where day = current_date`,
    );
    expect(search.rows).toEqual([
      { term: "kuka", searches: 3, visitors: 2, result_sum: 4, measured: 3, zero_searches: 2 },
    ]);

    const paths = await db.query<{ event: string; path: string; events: number; visitors: number }>(
      `select event, path, events, visitors from analytics_event_path_daily
       where day = current_date order by event`,
    );
    expect(paths.rows).toEqual([
      { event: "inquiry_submit", path: "/de/angebot/kuka/", events: 1, visitors: 1 },
      { event: "listing_view", path: "/de/angebot/kuka/", events: 1, visitors: 1 },
    ]);

    const funnel = await db.query<{ step: string; visitors: number }>(
      `select step, visitors from analytics_funnel_daily
       where day = current_date and funnel = 'inquiry' order by step`,
    );
    expect(funnel.rows).toEqual([
      { step: "inquiry_submit", visitors: 1 },
      { step: "listing_view", visitors: 1 },
    ]);
  });
});

test("admin_analytics_live and refresh refuse non-admins and hide raw identifiers", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await db.query("insert into user_roles (user_id, role) values ($1, 'owner')", [OWNER]);
    await db.query(
      `insert into analytics_events (day, ts, visitor_hash, event, path, device)
       values
         (current_date, now(), 'hash-now-secret', 'pageview', '/de/', 'desktop'),
         (current_date, now() - interval '10 minutes', 'hash-ten-secret', 'search', '/de/suche/', 'mobile'),
         (current_date, now() - interval '30 minutes', 'hash-old-secret', 'pageview', '/en/', 'desktop')`,
    );

    await asRole("anon");
    await expectRejected(() => db.query("select public.admin_analytics_live()"));
    await expectRejected(() => db.query("select public.admin_analytics_refresh()"));

    await asRole("authenticated", PLAIN, "aal2");
    await expectRejected(() => db.query("select public.admin_analytics_live()"));
    await expectRejected(() => db.query("select public.admin_analytics_refresh()"));
    const untouched = await db.exec("reset role").then(() =>
      db.query("select day from analytics_daily where dimension = 'total'"),
    );
    expect(untouched.rows).toEqual([]);

    await asRole("authenticated", OWNER, "aal1");
    await expectRejected(() => db.query("select public.admin_analytics_live()"));

    await asRole("authenticated", OWNER, "aal2");
    const live = await db.query<{ live: Record<string, unknown> }>("select public.admin_analytics_live() as live");
    const payload = JSON.stringify(live.rows[0]?.live);
    expect(payload).not.toContain("hash-now-secret");
    expect(payload).not.toContain("hash-ten-secret");
    expect(payload).not.toContain("hash-old-secret");
    expect(live.rows[0]?.live).toMatchObject({ active_5min: 1, active_15min: 2 });
    expect(typeof live.rows[0]?.live.as_of).toBe("string");
    const lastSeen = live.rows[0]?.live.last_seen as Record<string, string>;
    expect(lastSeen.pageview).toBeTruthy();
    expect(lastSeen.search).toBeTruthy();
    expect(payload).not.toMatch(/@|visitor_hash|\b\d{1,3}(?:\.\d{1,3}){3}\b/);

    const refreshed = await db.query<{ result: { aggregated: boolean; events_today: number; visitors_today: number } }>(
      "select public.admin_analytics_refresh() as result",
    );
    expect(refreshed.rows[0]?.result.aggregated).toBe(true);
    expect(refreshed.rows[0]?.result.events_today).toBe(3);
    expect(refreshed.rows[0]?.result.visitors_today).toBe(3);
    expect(JSON.stringify(refreshed.rows[0]?.result)).not.toContain("hash-");

    await db.exec("reset role");
    const daily = await db.query<{ pageviews: number; visitors: number }>(
      `select pageviews, visitors from analytics_daily where day = current_date and dimension = 'total'`,
    );
    expect(daily.rows).toEqual([{ pageviews: 2, visitors: 2 }]);
    const eventDaily = await db.query<{ events: number }>(
      `select events from analytics_event_daily where day = current_date and event = 'pageview'`,
    );
    expect(eventDaily.rows).toEqual([{ events: 2 }]);
  });
});

test("admins read the new aggregates and other roles do not", async () => {
  await scenario(async () => {
    await insertUser(OWNER, "Owner");
    await insertUser(PLAIN, "Plain");
    await db.query("insert into user_roles (user_id, role) values ($1, 'admin')", [OWNER]);
    await db.query(
      `insert into analytics_event_daily (day, event, events, visitors)
       values (current_date, 'pageview', 6, 4)`,
    );
    await db.query(
      `insert into analytics_search_daily (day, term, searches, visitors, result_sum, measured, zero_searches)
       values (current_date, 'arm', 2, 2, 0, 2, 2)`,
    );

    await asRole("authenticated", PLAIN, "aal2");
    expect((await db.query("select event from analytics_event_daily")).rows).toEqual([]);
    expect((await db.query("select term from analytics_search_daily")).rows).toEqual([]);
    await expectRejected(() =>
      db.query(
        `insert into analytics_event_daily (day, event, events, visitors)
         values (current_date, 'search', 1, 1)`,
      ),
    );

    await asRole("authenticated", OWNER, "aal2");
    const rows = await db.query<{ event: string; events: number }>(
      "select event, events from analytics_event_daily",
    );
    expect(rows.rows).toEqual([{ event: "pageview", events: 6 }]);
    const terms = await db.query<{ term: string }>("select term from analytics_search_daily");
    expect(terms.rows).toEqual([{ term: "arm" }]);
    await expectRejected(() => db.query("delete from analytics_event_daily"));
  });
});

test("purge_analytics drops aged v2 aggregates and keeps the recent day", async () => {
  await scenario(async () => {
    await db.query(
      `insert into analytics_event_daily (day, event, events, visitors)
       values
         (current_date, 'pageview', 1, 1),
         (((current_date - interval '24 months')::date - 1), 'pageview', 9, 9)`,
    );
    await db.query(
      `insert into analytics_search_daily (day, term, searches, visitors)
       values
         (current_date, 'arm', 2, 2),
         (((current_date - interval '24 months')::date - 1), 'alt', 2, 2)`,
    );
    await db.query(
      `insert into analytics_event_path_daily (day, event, path, events, visitors)
       values
         (current_date, 'listing_view', '/de/angebot/neu/', 1, 1),
         (((current_date - interval '24 months')::date - 1), 'listing_view', '/de/angebot/alt/', 4, 4)`,
    );
    await asDbRole("service_role");
    await db.query("select public.purge_analytics()");
    await db.exec("reset role");

    const events = await db.query<{ events: number }>("select events from analytics_event_daily");
    const terms = await db.query<{ term: string }>("select term from analytics_search_daily");
    const paths = await db.query<{ path: string }>("select path from analytics_event_path_daily");
    expect(events.rows).toEqual([{ events: 1 }]);
    expect(terms.rows).toEqual([{ term: "arm" }]);
    expect(paths.rows).toEqual([{ path: "/de/angebot/neu/" }]);
  });
});
