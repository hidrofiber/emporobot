import { readFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";
import { allowedOriginSet } from "./origin";
import { createSaltCache } from "./salt-cache";
import { sha256Hex, visitorHash } from "./hash";
import { handleTrack, type TrackDeps } from "./handle-track";
import { lookupCountry } from "./geo/lookup";
import { loadDefaultCountryTable } from "./geo/dbip";
import type { AnalyticsRecord } from "./constants";
import { recordAnalyticsEvent, rotateAnalyticsSalt, type ServiceConfig } from "./service-role";

const IP = "203.0.113.44";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15";

const table = await loadDefaultCountryTable();

afterEach(() => {
  vi.restoreAllMocks();
});

test("origins are the public hosts plus an optional local list", () => {
  const origins = allowedOriginSet("http://127.0.0.1:3847, http://localhost:3847");
  expect(origins.has("https://emporobot.com")).toBe(true);
  expect(origins.has("https://www.emporobot.com")).toBe(true);
  expect(origins.has("https://hidrofiber.github.io")).toBe(true);
  expect(origins.has("http://127.0.0.1:3847")).toBe(true);
  expect(origins.has("http://emporobot.com")).toBe(false);
  expect(origins.has("https://evil.example")).toBe(false);
  expect(allowedOriginSet("*").has("*")).toBe(false);
});

test("track rejects a foreign origin, a huge body, an unknown field, and bots", async () => {
  const { deps, recorded } = harness();
  const foreign = await handleTrack(request({ origin: "https://evil.example" }), deps);
  expect(foreign.status).toBe(403);
  expect(foreign.headers.get("access-control-allow-origin")).toBeNull();

  const preflight = await handleTrack(request({ method: "OPTIONS" }), deps);
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-origin")).toBe("https://emporobot.com");
  expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");

  const huge = await handleTrack(request({ body: "x".repeat(2049) }), deps);
  expect(huge.status).toBe(413);

  const extra = await handleTrack(request({ body: { event: "pageview", path: "/de/", ip: IP } }), deps);
  expect(extra.status).toBe(400);

  const bot = await handleTrack(
    request({
      userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      body: { event: "pageview", path: "/de/" },
    }),
    deps,
  );
  expect(bot.status).toBe(204);
  const curl = await handleTrack(
    request({ userAgent: "curl/8.4.0", body: { event: "pageview", path: "/de/" } }),
    deps,
  );
  expect(curl.status).toBe(204);
  expect(recorded).toEqual([]);
});

test("visitor hash is stable for one salt and changes with the next day's salt", async () => {
  const { deps, recorded, saltDays, setNow, setSalt } = harness();
  const body = { event: "pageview", path: "/de/", tz: "Europe/Berlin" };
  const first = await handleTrack(request({ body }), deps);
  const second = await handleTrack(request({ body }), deps);
  expect(first.status).toBe(204);
  expect(second.status).toBe(204);
  expect(saltDays).toEqual(["2026-11-30"]);
  expect(recorded[0]?.p_visitor_hash).toMatch(/^[a-f0-9]{64}$/);
  expect(recorded[1]?.p_visitor_hash).toBe(recorded[0]?.p_visitor_hash);
  expect(recorded[0]?.p_visitor_hash).toBe(await visitorHash("salt-a", IP, DESKTOP));
  expect(await visitorHash("salt-b", IP, DESKTOP)).not.toBe(recorded[0]?.p_visitor_hash);

  setSalt("salt-b");
  setNow(new Date("2026-12-01T00:00:00.000Z"));
  await handleTrack(request({ body }), deps);
  expect(saltDays).toEqual(["2026-11-30", "2026-12-01"]);
  expect(recorded[2]?.p_visitor_hash).toBe(await visitorHash("salt-b", IP, DESKTOP));
  expect(recorded[2]?.p_visitor_hash).not.toBe(recorded[0]?.p_visitor_hash);
});

test("the database payload never contains the IP, and the country falls back without storing it", async () => {
  const logs: unknown[][] = [];
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logs.push(args);
    });
  }
  const { deps, recorded } = harness();
  const response = await handleTrack(
    request({
      body: {
        event: "pageview",
        path: "/de/",
        referrer: "https://news.example/a/b?q=1",
        utm_source: "newsletter",
        utm_medium: "user@example.com",
        search_term: "arm@example.com",
        locale: "de",
        viewport_width: 1280,
        tz: "Europe/Berlin",
      },
      forwardedFor: "198.51.100.20",
    }),
    deps,
  );
  expect(response.status).toBe(204);
  const payload = JSON.stringify(recorded);
  expect(payload).not.toContain(IP);
  expect(payload).not.toContain("198.51.100.20");
  expect(payload).not.toContain("user@example.com");
  expect(payload).not.toContain("arm@example.com");
  expect(await response.text()).not.toContain(IP);
  expect(JSON.stringify(logs)).not.toContain(IP);

  expect(recorded[0]).toMatchObject({
    p_event: "pageview",
    p_path: "/de/",
    p_referrer_host: "news.example",
    p_utm_source: "newsletter",
    p_utm_medium: null,
    p_search_term: null,
    p_country: "DE",
    p_device: "desktop",
    p_locale: "de",
  });

  const leaked = harness();
  const failed = await handleTrack(request({ body: { event: "pageview", path: "/de/" } }), {
    ...leaked.deps,
    saltForDay: async () => {
      throw new Error(`connect ${IP}`);
    },
  });
  expect(failed.status).toBe(503);
  expect(await failed.text()).not.toContain(IP);
  expect(leaked.recorded).toEqual([]);
});

test("country lookup prefers the table, then the timezone, and never echoes the address", async () => {
  const { deps, recorded } = harness();
  await handleTrack(
    request({
      ip: "8.8.8.8",
      body: { event: "pageview", path: "/de/", tz: "Europe/Vienna" },
    }),
    deps,
  );
  await handleTrack(
    request({
      ip: "10.1.2.3",
      body: { event: "pageview", path: "/de/", tz: "Europe/Zurich" },
    }),
    deps,
  );
  await handleTrack(
    request({
      ip: null,
      body: { event: "pageview", path: "/en/", tz: "Europe/Vienna" },
    }),
    deps,
  );
  await handleTrack(
    request({
      ip: "88.198.1.1",
      body: { event: "pageview", path: "/de/", tz: "Europe/Vienna" },
    }),
    deps,
  );
  expect(recorded.map((row) => row.p_country)).toEqual(["US", "CH", "AT", "DE"]);
  const dumped = JSON.stringify(recorded);
  for (const ip of ["8.8.8.8", "10.1.2.3", "88.198.1.1"]) expect(dumped).not.toContain(ip);
  for (const code of recorded.map((row) => row.p_country)) {
    expect(code).toMatch(/^[A-Z]{2}$/);
  }
  expect(lookupCountry("8.8.8.8", "Europe/Berlin", table)).toBe("US");
});

test("referrer hosts drop the path and our own sites, and the device follows the user agent", async () => {
  const cases: { referrer?: string; userAgent?: string; viewport?: number; host: string | null; device: string }[] = [
    { referrer: "https://www.google.com/search?q=robots", host: "www.google.com", device: "desktop" },
    { referrer: "https://EMPOROBOT.com/de/kontakt/", host: null, device: "desktop" },
    { referrer: "https://www.emporobot.com/", host: null, device: "desktop" },
    { referrer: "https://hidrofiber.github.io/emporobot/de/", host: null, device: "desktop" },
    { referrer: "https://news.example:8080/a/b?x=1#y", host: "news.example", device: "desktop" },
    { referrer: "javascript:alert(1)", host: null, device: "desktop" },
    { userAgent: IPHONE, viewport: 1400, host: null, device: "mobile" },
    { userAgent: IPAD, viewport: 1400, host: null, device: "tablet" },
    { userAgent: "MysteryDevice/1.0", viewport: 400, host: null, device: "mobile" },
    { userAgent: "MysteryDevice/1.0", viewport: 800, host: null, device: "tablet" },
    { userAgent: "MysteryDevice/1.0", host: null, device: "unknown" },
    { userAgent: "EmporobotPreview/1.0", viewport: 1280, host: null, device: "desktop" },
  ];
  const { deps, recorded } = harness();
  for (const item of cases) {
    const response = await handleTrack(
      request({
        userAgent: item.userAgent ?? DESKTOP,
        body: {
          event: "pageview",
          path: "/de/",
          referrer: item.referrer ?? null,
          viewport_width: item.viewport ?? null,
          tz: "Europe/Berlin",
        },
      }),
      deps,
    );
    expect(response.status, JSON.stringify(item)).toBe(204);
  }
  expect(recorded.map((row) => [row.p_referrer_host, row.p_device])).toEqual(
    cases.map((item) => [item.host, item.device]),
  );
});

test("the PostgREST write carries the hash and not the IP", async () => {
  const calls: { url: string; body: string }[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, body });
    if (url.endsWith("/rpc/rotate_analytics_salt")) return new Response(JSON.stringify("salt-a"), { status: 200 });
    if (url.endsWith("/rpc/record_analytics_event")) return new Response("true", { status: 200 });
    return new Response("no", { status: 500 });
  };
  const config: ServiceConfig = { url: "https://example.supabase.co", serviceRoleKey: "test-key", fetchImpl };
  const cache = createSaltCache();
  const response = await handleTrack(request({ body: { event: "pageview", path: "/de/", tz: "Europe/Berlin" } }), {
    now: () => new Date("2026-11-30T12:00:00.000Z"),
    origins: allowedOriginSet(undefined),
    saltForDay: (day) => cache.saltFor(day, (current) => rotateAnalyticsSalt(config, current)),
    lookupCountry: (ip, tz) => lookupCountry(ip, tz, table),
    record: (event) => recordAnalyticsEvent(config, event),
  });
  expect(response.status).toBe(204);
  expect(await response.text()).not.toContain("test-key");
  const saltCall = calls.find((call) => call.url.endsWith("/rpc/rotate_analytics_salt"));
  const writeCall = calls.find((call) => call.url.endsWith("/rpc/record_analytics_event"));
  expect(saltCall?.body).toBe(JSON.stringify({ p_day: "2026-11-30" }));
  expect(writeCall?.body).toContain(await sha256Hex(`salt-a|${IP}|${DESKTOP}`));
  for (const call of calls) {
    expect(call.body).not.toContain(IP);
    expect(call.body).not.toContain("test-key");
  }
});

test("the edge entrypoints stay free of embedded keys", () => {
  const config = readFileSync("supabase/config.toml", "utf8");
  expect(config).toContain("[functions.track]\nverify_jwt = false");
  expect(config).toContain("[functions.log-error]\nverify_jwt = false");
  for (const name of ["track", "log-error"] as const) {
    const source = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");
    expect(source).not.toMatch(/sb_secret_|eyJ[A-Za-z0-9_-]{20,}/);
    expect(source).toContain(name === "track" ? "handleTrack" : "handleLogError");
  }
});

function harness() {
  const recorded: AnalyticsRecord[] = [];
  const saltDays: string[] = [];
  let salt = "salt-a";
  let now = new Date("2026-11-30T12:00:00.000Z");
  const cache = createSaltCache();
  const deps: TrackDeps = {
    now: () => now,
    origins: allowedOriginSet("http://127.0.0.1:3847"),
    saltForDay: (day) =>
      cache.saltFor(day, async (current) => {
        saltDays.push(current);
        return salt;
      }),
    lookupCountry: (ip, tz) => lookupCountry(ip, tz, table),
    record: async (event) => {
      recorded.push(event);
      return true;
    },
  };
  return {
    deps,
    recorded,
    saltDays,
    setSalt(next: string) {
      salt = next;
    },
    setNow(next: Date) {
      now = next;
    },
  };
}

function request(options: {
  method?: string;
  origin?: string;
  userAgent?: string;
  ip?: string | null;
  forwardedFor?: string;
  body?: unknown;
}) {
  const method = options.method ?? "POST";
  const headers = new Headers();
  if (options.origin !== "") headers.set("origin", options.origin ?? "https://emporobot.com");
  headers.set("user-agent", options.userAgent ?? DESKTOP);
  if (options.ip !== null) headers.set("cf-connecting-ip", options.ip ?? IP);
  if (options.forwardedFor) headers.set("x-forwarded-for", options.forwardedFor);
  const raw = options.body == null || typeof options.body === "string" ? (options.body as string | undefined) : JSON.stringify(options.body);
  return new Request("https://example.supabase.co/functions/v1/track", {
    method,
    headers,
    body: method === "GET" || method === "OPTIONS" ? undefined : raw,
  });
}
