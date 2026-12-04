import { readFileSync } from "node:fs";
import { afterEach, expect, test, vi } from "vitest";
import { isAdminPath } from "./admin-path";
import { bindPageAnalytics, isAnalyticsEnabled, resetAnalyticsState, trackEvent } from "./beacon";

const URL_KEY = "NEXT_PUBLIC_SUPABASE_URL";
const FLAG = "NEXT_PUBLIC_ANALYTICS_ENABLED";
const BASE = "NEXT_PUBLIC_BASE_PATH";
const SUPABASE = "https://example.supabase.co";

afterEach(() => {
  delete process.env[FLAG];
  delete process.env[URL_KEY];
  delete process.env[BASE];
  delete process.env.NEXT_PUBLIC_RELEASE;
  resetAnalyticsState();
  vi.unstubAllGlobals();
});

test("admin paths include the locale prefix and the base path", () => {
  for (const path of ["/admin", "/admin/", "/de/admin", "/de/admin/", "/en/admin/users", "/de/admin?x=1"]) {
    expect(isAdminPath(path), path).toBe(true);
  }
  expect(isAdminPath("/de/administrator")).toBe(false);
  expect(isAdminPath("/de/kontakt/")).toBe(false);
  expect(isAdminPath("/emporobot/de/admin/", "/emporobot")).toBe(true);
  expect(isAdminPath("/emporobot/en/admin", "/emporobot")).toBe(true);
  expect(isAdminPath("/emporobot/admin/", "/emporobot")).toBe(true);
  expect(isAdminPath("/emporobot/de/kontakt/", "/emporobot")).toBe(false);
});

test("the beacon stays inert unless the flag is exactly 1 and the URL is set", () => {
  const browser = installBrowser("/de/");
  expect(isAnalyticsEnabled({})).toBe(false);
  expect(isAnalyticsEnabled({ [FLAG]: "0", [URL_KEY]: SUPABASE })).toBe(false);
  expect(isAnalyticsEnabled({ [FLAG]: "1" })).toBe(false);
  expect(isAnalyticsEnabled({ [FLAG]: "1", [URL_KEY]: "  " })).toBe(false);

  delete process.env[FLAG];
  process.env[URL_KEY] = SUPABASE;
  expect(() => trackEvent("pageview")).not.toThrow();
  process.env[FLAG] = "0";
  expect(() => trackEvent("search", { search_term: "arm" })).not.toThrow();
  expect(browser.sent).toEqual([]);
  expect(browser.win.onerror).toBeNull();
});

test("the beacon stays silent on /admin, /de/admin/ and /en/admin/", () => {
  process.env[FLAG] = "1";
  process.env[URL_KEY] = SUPABASE;
  for (const path of ["/admin", "/admin/", "/de/admin/", "/en/admin/"]) {
    const browser = installBrowser(path);
    trackEvent("pageview");
    bindPageAnalytics(SUPABASE);
    expect(browser.sent, path).toEqual([]);
    expect(browser.fetches, path).toEqual([]);
    expect(browser.win.onerror).toBeNull();
  }
  process.env[BASE] = "/emporobot";
  const prefixed = installBrowser("/emporobot/en/admin/");
  trackEvent("pageview");
  bindPageAnalytics(SUPABASE);
  expect(prefixed.sent).toEqual([]);
  expect(prefixed.fetches).toEqual([]);
});

test("admin routes and a missing window send nothing", () => {
  process.env[FLAG] = "1";
  process.env[URL_KEY] = SUPABASE;
  const admin = installBrowser("/de/admin/");
  trackEvent("pageview");
  bindPageAnalytics(SUPABASE);
  expect(admin.sent).toEqual([]);
  expect(admin.win.onerror).toBeNull();

  process.env[BASE] = "/emporobot";
  const prefixed = installBrowser("/emporobot/en/admin/users/");
  trackEvent("pageview");
  expect(prefixed.sent).toEqual([]);

  delete process.env[FLAG];
  vi.unstubAllGlobals();
  vi.stubGlobal(
    "window",
    new Proxy(
      {},
      {
        get() {
          throw new Error("touched");
        },
      },
    ),
  );
  expect(() => {
    trackEvent("pageview");
    bindPageAnalytics(SUPABASE);
  }).not.toThrow();
});

test("an enabled pageview uses sendBeacon and a clean payload", async () => {
  process.env[FLAG] = "1";
  process.env[URL_KEY] = SUPABASE;
  process.env[BASE] = "/emporobot";
  const browser = installBrowser("/emporobot/de/kontakt/", "?utm_source=newsletter&utm_medium=email&utm_source_ignored=1");
  browser.win.location.search = "?utm_source=newsletter&utm_medium=email&utm_campaign=user@example.com";
  const cleanup = bindPageAnalytics(SUPABASE);
  expect(browser.sent).toHaveLength(1);
  const body = JSON.parse(await browser.sent[0]!.data.text()) as Record<string, unknown>;
  const allowed = ["event", "path", "referrer", "utm_source", "utm_medium", "utm_campaign", "locale", "viewport_width", "tz", "search_term"];
  expect(Object.keys(body).every((key) => allowed.includes(key))).toBe(true);
  expect(body).toMatchObject({
    event: "pageview",
    path: "/de/kontakt/",
    referrer: "https://news.example/path?q=1",
    utm_source: "newsletter",
    utm_medium: "email",
    locale: "de",
    viewport_width: 390,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  expect(body).not.toHaveProperty("utm_campaign");
  expect(body).not.toHaveProperty("search_term");
  expect(body).not.toHaveProperty("ip");
  expect(JSON.stringify(body)).not.toContain("@");
  expect(browser.sent[0]!.url).toBe(`${SUPABASE}/functions/v1/track`);
  expect(browser.win.onerror).toBeTypeOf("function");

  browser.win.location.pathname = "/emporobot/de/admin/";
  browser.win.onerror?.("user@example.com failed", "", 0, 0, new TypeError("user@example.com failed"));
  expect(browser.sent).toHaveLength(1);

  browser.win.location.pathname = "/emporobot/de/kontakt/";
  browser.win.onerror?.("user@example.com failed", "", 0, 0, new TypeError("user@example.com failed"));
  expect(browser.sent).toHaveLength(2);
  const errorBody = JSON.parse(await browser.sent[1]!.data.text()) as Record<string, unknown>;
  expect(errorBody).toMatchObject({
    source: "web",
    level: "error",
    code: "TypeError",
    message: "[email] failed",
    path: "/de/kontakt/",
  });
  expect(JSON.stringify(errorBody)).not.toContain("user@example.com");
  expect(browser.sent[1]!.url).toBe(`${SUPABASE}/functions/v1/log-error`);

  cleanup?.();
  expect(browser.win.onerror).toBeNull();
});

test("search events and the fetch fallback stay within the schema", async () => {
  process.env[FLAG] = "1";
  process.env[URL_KEY] = SUPABASE;
  const browser = installBrowser("/de/suche/", "?q=arm");
  browser.setBeacon(false);
  trackEvent("search", { search_term: "arm" });
  trackEvent("search", { search_term: "buyer@example.com" });
  expect(browser.sent).toEqual([]);
  expect(browser.fetches).toHaveLength(2);
  const first = JSON.parse(String(browser.fetches[0]!.init.body)) as Record<string, unknown>;
  const second = JSON.parse(String(browser.fetches[1]!.init.body)) as Record<string, unknown>;
  expect(first).toMatchObject({ event: "search", path: "/de/suche/", search_term: "arm" });
  expect(second).not.toHaveProperty("search_term");
  expect(JSON.stringify(second)).not.toContain("buyer@example.com");
  expect(browser.fetches[0]!.init).toMatchObject({
    method: "POST",
    keepalive: true,
    credentials: "omit",
    headers: { "content-type": "text/plain;charset=UTF-8" },
  });
  expect(JSON.stringify(browser.fetches[0]!.init.headers)).not.toMatch(/authorization|apikey|service/i);
  expect(browser.fetches[0]!.url).toBe(`${SUPABASE}/functions/v1/track`);
});

test("listing and enquiry beacons keep the offer slug in the path", () => {
  process.env[FLAG] = "1";
  process.env[URL_KEY] = SUPABASE;
  const browser = installBrowser("/de/angebot/", "?slug=kuka-1");
  browser.setBeacon(false);
  trackEvent("listing_view", { path: "/de/angebot/kuka-1/" });
  trackEvent("inquiry_submit", { path: "/en/angebot/kuka-1/" });
  const listing = JSON.parse(String(browser.fetches[0]!.init.body)) as Record<string, unknown>;
  const enquiry = JSON.parse(String(browser.fetches[1]!.init.body)) as Record<string, unknown>;
  expect(listing).toMatchObject({ event: "listing_view", path: "/de/angebot/kuka-1/" });
  expect(enquiry).toMatchObject({ event: "inquiry_submit", path: "/en/angebot/kuka-1/" });
  expect(listing.path).not.toBe("/de/angebot/");
  expect(JSON.stringify(listing)).not.toContain("slug=");
  const live = readFileSync("src/components/live-listing.tsx", "utf8");
  const purchase = readFileSync("src/components/purchase-enquiry.tsx", "utf8");
  expect(live).toContain("path: `/${locale}/angebot/${listing.id}/`");
  expect(purchase).toContain("path: `/${locale}/angebot/${listingId}/`");
});

test("the global reporter is throttled and the client code touches no storage", () => {
  process.env[FLAG] = "1";
  process.env[URL_KEY] = SUPABASE;
  const browser = installBrowser("/en/");
  bindPageAnalytics(SUPABASE);
  const report = browser.win.onerror;
  expect(report).toBeTypeOf("function");
  for (let i = 0; i < 12; i++) report?.(`Fehler ${i}`, "", 0, 0, new Error(`Fehler ${i}`));
  report?.("Fehler 0", "", 0, 0, new Error("Fehler 0"));
  const errors = browser.sent.filter((item) => item.url.endsWith("/log-error"));
  expect(errors).toHaveLength(8);
  expect(browser.sent.some((item) => item.url.endsWith("/track"))).toBe(true);

  for (const file of [
    "src/lib/analytics/beacon.ts",
    "src/lib/analytics/admin-path.ts",
    "src/components/analytics-beacon.tsx",
    "src/components/analytics-gate.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    expect(source, file).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
    expect(source, file).not.toMatch(/SERVICE_ROLE|service_role|sb_secret_/);
    expect(source, file).not.toMatch(/dbip|handle-track|handle-log-error/);
  }
  const gate = readFileSync("src/components/analytics-gate.tsx", "utf8");
  expect(gate.indexOf('NEXT_PUBLIC_ANALYTICS_ENABLED !== "1"')).toBeLessThan(gate.indexOf("import("));
  const beacon = readFileSync("src/lib/analytics/beacon.ts", "utf8");
  expect(beacon).toContain(
    "env ? env.NEXT_PUBLIC_ANALYTICS_ENABLED : process.env.NEXT_PUBLIC_ANALYTICS_ENABLED",
  );
  expect(beacon).toContain("env ? env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL");
  expect(beacon).toContain('process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""');
  expect(beacon).toContain("process.env.NEXT_PUBLIC_RELEASE?.trim()");
  expect(beacon).not.toMatch(/=\s*process\.env\s*(?:[;),]|$)/m);
  expect(beacon).not.toMatch(/\?\?\s*process\.env\b/);
  for (const file of [
    "src/components/analytics-beacon.tsx",
    "src/components/analytics-gate.tsx",
    "src/components/analytics-gate-off.tsx",
    "src/lib/analytics/admin-path.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    expect(source, file).not.toMatch(/=\s*process\.env\s*(?:[;),]|$)/m);
    expect(source, file).not.toMatch(/\?\?\s*process\.env\b/);
  }
  const off = readFileSync("src/components/analytics-gate-off.tsx", "utf8");
  expect(off).not.toMatch(/sendBeacon|analytics-beacon|localStorage|sessionStorage/);
  expect(readFileSync("next.config.ts", "utf8")).toContain("analytics-gate-off.tsx");
  const layout = readFileSync("src/app/(site)/[locale]/layout.tsx", "utf8");
  expect(layout).toContain("<AnalyticsGate />");
});

function installBrowser(pathname: string, search = "") {
  const sent: { url: string; data: Blob }[] = [];
  const fetches: { url: string; init: RequestInit }[] = [];
  let beaconOk = true;
  const win = {
    location: { pathname, search, href: `https://emporobot.com${pathname}` },
    innerWidth: 390,
    document: {
      referrer: "https://news.example/path?q=1",
      documentElement: { lang: "de" },
      get cookie(): string {
        throw new Error("cookie");
      },
      set cookie(_value: string) {
        throw new Error("cookie");
      },
    },
    navigator: {
      sendBeacon(url: string, data: Blob) {
        if (!beaconOk) return false;
        sent.push({ url, data });
        return true;
      },
    },
    fetch(url: string, init: RequestInit) {
      fetches.push({ url, init });
      return Promise.resolve(new Response(null, { status: 204 }));
    },
    onerror: null as Window["onerror"],
    onunhandledrejection: null as Window["onunhandledrejection"],
    get localStorage(): Storage {
      throw new Error("localStorage");
    },
    get sessionStorage(): Storage {
      throw new Error("sessionStorage");
    },
  };
  vi.stubGlobal("window", win);
  return {
    win,
    sent,
    fetches,
    setBeacon(value: boolean) {
      beaconOk = value;
    },
  };
}
