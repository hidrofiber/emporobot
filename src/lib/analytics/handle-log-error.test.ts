import { expect, test } from "vitest";
import { ERROR_DAILY_CAP, type StoredError } from "./constants";
import { handleLogError, type ErrorLogStore, type LogErrorDeps } from "./handle-log-error";
import { allowedOriginSet } from "./origin";
import { createDailyCap } from "./rate-limit";
import { createSaltCache } from "./salt-cache";
import { createErrorLogStore, rotateAnalyticsSalt, type ServiceConfig } from "./service-role";

const IP = "203.0.113.44";
const EMAIL = "user@example.com";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0";

test("log-error checks the origin and the body limit", async () => {
  const { deps, rows } = memory();
  const foreign = await handleLogError(errorRequest({ origin: "https://evil.example" }), deps);
  expect(foreign.status).toBe(403);
  expect(foreign.headers.get("access-control-allow-origin")).toBeNull();

  const preflight = await handleLogError(errorRequest({ method: "OPTIONS" }), deps);
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-origin")).toBe("https://www.emporobot.com");

  const local = await handleLogError(
    errorRequest({ origin: "http://127.0.0.1:3847", body: { source: "web", level: "warn", message: "knapp" } }),
    deps,
  );
  expect(local.status).toBe(204);

  const huge = await handleLogError(errorRequest({ body: "y".repeat(2049) }), deps);
  expect(huge.status).toBe(413);
  const edge = await handleLogError(
    errorRequest({ body: { source: "edge", level: "error", message: "nein" } }),
    deps,
  );
  expect(edge.status).toBe(400);
  const extra = await handleLogError(
    errorRequest({ body: { source: "web", level: "error", message: "nein", ip: IP } }),
    deps,
  );
  expect(extra.status).toBe(400);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.level).toBe("warn");
});

test("messages are masked and shortened, and nothing stores the IP or the address", async () => {
  const { deps, rows } = memory();
  const message = `${EMAIL} ${"x".repeat(600)} other@example.com`;
  const response = await handleLogError(
    errorRequest({
      body: {
        source: "web",
        level: "error",
        code: "TypeError",
        message,
        path: "/de/kontakt/",
        release: "2026.11.30",
        fingerprint: "fingerprint-mail",
      },
    }),
    deps,
  );
  expect(response.status).toBe(204);
  expect(rows).toHaveLength(1);
  const row = rows[0]!;
  expect(row.message).toHaveLength(500);
  expect(row.message.startsWith("[email]")).toBe(true);
  const dumped = JSON.stringify(rows);
  expect(dumped).not.toContain(EMAIL);
  expect(dumped).not.toContain("other@example.com");
  expect(dumped).not.toContain("@");
  expect(dumped).not.toContain(IP);
  expect(row.path).toBe("/de/kontakt/");
  expect(row.code).toBe("TypeError");
  expect(row.release).toBe("2026.11.30");
  expect(row.source).toBe("web");
});

test("the same fingerprint increments today's count, and the 21st error is dropped", async () => {
  const { deps, rows, setNow } = memory();
  const body = {
    source: "web",
    level: "error",
    message: "etwas ging schief",
    path: "/de/",
    fingerprint: "fingerprint-cap",
  };
  for (let i = 0; i < ERROR_DAILY_CAP; i++) {
    const response = await handleLogError(errorRequest({ body }), deps);
    expect(response.status).toBe(204);
  }
  expect(rows).toHaveLength(1);
  expect(rows[0]?.count).toBe(ERROR_DAILY_CAP);

  const blocked = await handleLogError(errorRequest({ body }), deps);
  expect(blocked.status).toBe(204);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.count).toBe(ERROR_DAILY_CAP);

  setNow(new Date("2026-12-01T03:00:00.000Z"));
  const nextDay = await handleLogError(errorRequest({ body }), deps);
  expect(nextDay.status).toBe(204);
  expect(rows).toHaveLength(2);
  expect(rows[1]?.count).toBe(1);
  expect(JSON.stringify(rows)).not.toContain(IP);
});

test("the error_log write updates last_seen_at and never sends the IP or an address", async () => {
  const calls: { url: string; method: string; body: string }[] = [];
  let existing: { id: string; count: number } | null = null;
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method, body });
    if (url.includes("/rpc/rotate_analytics_salt")) return new Response(JSON.stringify("salt-a"), { status: 200 });
    if (method === "GET") return new Response(JSON.stringify(existing ? [existing] : []), { status: 200 });
    if (method === "POST") {
      existing = { id: "row-1", count: 1 };
      return new Response(null, { status: 201 });
    }
    if (method === "PATCH") return new Response(null, { status: 204 });
    return new Response("no", { status: 500 });
  };
  const config: ServiceConfig = { url: "https://example.supabase.co", serviceRoleKey: "test-key", fetchImpl };
  const cache = createSaltCache();
  const store = createErrorLogStore(config);
  const deps: LogErrorDeps = {
    now: () => new Date("2026-11-30T12:00:00.000Z"),
    origins: allowedOriginSet(undefined),
    saltForDay: (day) => cache.saltFor(day, (current) => rotateAnalyticsSalt(config, current)),
    allow: createDailyCap(ERROR_DAILY_CAP).allow,
    store,
  };
  const body = {
    source: "web",
    level: "fatal",
    message: `Fehler ${EMAIL}`,
    path: "/en/",
    fingerprint: "fingerprint-http",
  };
  await handleLogError(errorRequest({ origin: "https://hidrofiber.github.io", body }), deps);
  await handleLogError(errorRequest({ origin: "https://hidrofiber.github.io", body }), deps);

  const insert = calls.find((call) => call.method === "POST" && call.url.includes("/error_log"));
  const bump = calls.find((call) => call.method === "PATCH");
  const salt = calls.find((call) => call.url.includes("rotate_analytics_salt"));
  expect(JSON.parse(insert?.body ?? "{}")).toMatchObject({
    source: "web",
    level: "fatal",
    message: "Fehler [email]",
    path: "/en/",
    fingerprint: "fingerprint-http",
    count: 1,
  });
  expect(JSON.parse(bump?.body ?? "{}")).toEqual({
    count: 2,
    last_seen_at: "2026-11-30T12:00:00.000Z",
  });
  expect(salt?.body).toBe(JSON.stringify({ p_day: "2026-11-30" }));
  for (const call of calls) {
    expect(call.body).not.toContain(IP);
    expect(call.body).not.toContain(EMAIL);
    expect(call.body).not.toContain("test-key");
  }
});

function memory() {
  const rows: (StoredError & { id: string; at: string; last_seen_at: string; count: number })[] = [];
  let now = new Date("2026-11-30T12:00:00.000Z");
  const cache = createSaltCache();
  const cap = createDailyCap(ERROR_DAILY_CAP);
  const store: ErrorLogStore = {
    async findToday(fingerprint, day) {
      const row = rows.find((item) => item.fingerprint === fingerprint && item.at.slice(0, 10) === day);
      return row ? { id: row.id, count: row.count } : null;
    },
    async insert(row, at) {
      rows.push({ ...row, id: `id-${rows.length + 1}`, at, last_seen_at: at, count: 1 });
    },
    async bump(id, count, lastSeenAt) {
      const row = rows.find((item) => item.id === id);
      if (!row) throw new Error("missing");
      row.count = count;
      row.last_seen_at = lastSeenAt;
    },
  };
  const deps: LogErrorDeps = {
    now: () => now,
    origins: allowedOriginSet("http://127.0.0.1:3847"),
    saltForDay: (day) => cache.saltFor(day, async () => "salt-a"),
    allow: (hash, day) => cap.allow(hash, day),
    store,
  };
  return {
    deps,
    rows,
    setNow(next: Date) {
      now = next;
    },
  };
}

function errorRequest(options: { method?: string; origin?: string; body?: unknown }) {
  const method = options.method ?? "POST";
  const headers = new Headers({
    origin: options.origin ?? "https://www.emporobot.com",
    "user-agent": UA,
    "cf-connecting-ip": IP,
  });
  const raw =
    options.body == null || typeof options.body === "string" ? (options.body as string | undefined) : JSON.stringify(options.body);
  return new Request("https://example.supabase.co/functions/v1/log-error", {
    method,
    headers,
    body: method === "OPTIONS" ? undefined : (raw ?? JSON.stringify({ source: "web", level: "error", message: "x" })),
  });
}
