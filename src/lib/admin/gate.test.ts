import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { buildVisitorModel, linePaths, sumErrors, type DailyRow, type FunnelRow } from "./analytics";
import { createAdminApiFrom, type AdminDatabase } from "./api";
import { adminCopy } from "./copy";
import { addDays, berlinToday, customRange, presetRange, queryWindow } from "./dates";
import { readAdminPublicEnv } from "./env";
import { phaseFromEntry, type EntrySnapshot } from "./gate";
import { adminRobots, ADMIN_ROBOTS_DISALLOW, isAdminSitemapCandidate } from "./indexing";
import { adminHref } from "./paths";
import { ADMIN_IDLE_MS, clearAdminIdle, formatIdleRemaining, readAdminIdle, touchAdminIdle } from "./session";

const today = "2026-11-30";

function snapshot(patch: Partial<EntrySnapshot> = {}): EntrySnapshot {
  return {
    signedIn: false,
    email: null,
    assurance: null,
    assuranceError: false,
    factorId: null,
    factorError: false,
    isAdmin: null,
    adminError: false,
    isOwner: false,
    userId: null,
    ...patch,
  };
}

test("the gate stays closed without a session, aal2 or an admin role", () => {
  expect(phaseFromEntry(snapshot())).toEqual({ kind: "signed-out", notice: null });
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal1", email: "a@example.com" }))).toEqual({
    kind: "missing-2fa",
    email: "a@example.com",
  });
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal1", factorId: "factor-1" })).kind).toBe("totp");
  expect(phaseFromEntry(snapshot({ signedIn: true, assuranceError: true })).kind).toBe("unreachable");
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal2", isAdmin: false })).kind).toBe("not-admin");
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal2", adminError: true })).kind).toBe("unreachable");
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal2", isAdmin: true, isOwner: true, email: "a@example.com" }))).toEqual({
    kind: "ready",
    email: "a@example.com",
    role: "owner",
    userId: null,
  });
  const admin = phaseFromEntry(snapshot({ signedIn: true, assurance: "aal2", isAdmin: true }));
  expect(admin.kind).toBe("ready");
  if (admin.kind === "ready") expect(admin.role).toBe("admin");
});

test("sign-in, a rejected code and a missing admin role never open the shell", async () => {
  const db = fakeDb();
  const api = createAdminApiFrom(db);
  expect((await api.readEntry()).kind).toBe("signed-out");
  expect((await api.signIn("a@example.com", "wrong")).kind).toBe("password-error");
  db.passwordOk = true;
  db.level = "aal1";
  expect((await api.signIn("a@example.com", "secret")).kind).toBe("missing-2fa");
  db.factorId = "factor-1";
  const totp = await api.signIn("a@example.com", "secret");
  expect(totp.kind).toBe("totp");
  if (totp.kind !== "totp") return;
  expect((await api.verifyCode(totp.factorId, "000000", totp.email)).kind).toBe("totp");
  db.codeOk = true;
  db.level = "aal2";
  db.admin = false;
  expect((await api.verifyCode(totp.factorId, "123456", totp.email)).kind).toBe("not-admin");
  db.admin = true;
  db.owner = true;
  expect(await api.verifyCode(totp.factorId, "123456", totp.email)).toMatchObject({ kind: "ready", role: "owner" });
});

test("visitor figures censor groups under 5 and stay empty without rows", () => {
  const empty = buildVisitorModel({ rows: [], funnels: [], range: presetRange("30", today), today, locale: "de" });
  expect(empty.empty).toBe(true);
  expect(empty.line).toBeNull();
  expect(empty.todayText).toBe("0");
  expect(empty.pages).toEqual([]);
  expect(empty.listing).toEqual([]);

  const rows: DailyRow[] = [
    { day: today, dimension: "total", value: "all", pageviews: 12, visitors: 8 },
    { day: addDays(today, -7), dimension: "total", value: "all", pageviews: 4, visitors: 6 },
    { day: today, dimension: "path", value: "/de/", pageviews: 9, visitors: 7 },
    { day: today, dimension: "path", value: "/de/suche/", pageviews: 3, visitors: 2 },
    { day: today, dimension: "country", value: "DE", pageviews: 10, visitors: 8 },
    { day: today, dimension: "referrer_host", value: "news.example", pageviews: 6, visitors: 5 },
    { day: today, dimension: "utm_source", value: "newsletter", pageviews: 2, visitors: 2 },
    { day: today, dimension: "device", value: "mobile", pageviews: 11, visitors: 8 },
    { day: today, dimension: "search_term", value: "arm", pageviews: 4, visitors: 3 },
  ];
  const funnels: FunnelRow[] = [
    { day: today, funnel: "waitlist", step: "waitlist_view", visitors: 8 },
    { day: today, funnel: "waitlist", step: "waitlist_submit", visitors: 3 },
    { day: today, funnel: "listing", step: "listing_view", visitors: 9 },
  ];
  const model = buildVisitorModel({ rows, funnels, range: { from: today, to: today }, today, locale: "de" });
  expect(model.empty).toBe(false);
  expect(model.todayText).toBe("8");
  expect(model.todayDelta).toEqual({ text: "+33 % zur Vorwoche", direction: "up" });
  expect(model.pages.map((item) => item.text)).toEqual(["9", "<5"]);
  expect(model.pages[1]?.width).toBe(12);
  expect(JSON.stringify(model.pages)).not.toContain("\"3\"");
  expect(model.countries[0]).toMatchObject({ label: "Deutschland", text: "10" });
  expect(model.utm[0]?.text).toBe("<5");
  expect(model.devices[0]?.label).toBe("Telefon");
  expect(model.searches[0]?.text).toBe("<5");
  expect(model.waitlist.map((step) => step.text)).toEqual(["8", "<5", "0"]);
  expect(model.listing[0]?.label).toBe("Inserat angesehen");
  expect(model.line).not.toBeNull();
  expect(linePaths([0, 0])).toBeNull();

  const hiddenToday = buildVisitorModel({
    rows: [{ day: today, dimension: "total", value: "all", pageviews: 3, visitors: 2 }],
    funnels: [],
    range: { from: today, to: today },
    today,
    locale: "en",
  });
  expect(hiddenToday.todayText).toBe("<5");
  expect(hiddenToday.todayDelta).toBeNull();
  expect(sumErrors([{ count: 1 }, { count: 2 }])).toBe(3);
  expect(adminCopy("en").cookiefrei).toBe("Cookieless, aggregated");
  expect(adminCopy("de").unavailable).toBe("Noch nicht verfügbar");
  expect(adminCopy("en").unavailable).toBe("Not available yet");
});

test("ranges stay inside 24 months and the idle clock ends at 30 minutes", () => {
  expect(presetRange("7", today)).toEqual({ from: "2026-11-24", to: today });
  expect(presetRange("30", today).from).toBe("2026-11-01");
  expect(queryWindow({ from: "2026-11-20", to: "2026-11-25" }, today).to).toBe(today);
  expect(customRange("2026-12-01", today, today)).toEqual({ error: "order" });
  expect(customRange(today, "2026-12-02", today)).toEqual({ error: "future" });
  expect(customRange("2020-01-01", today, today)).toEqual({ error: "span" });
  expect(customRange("nope", today, today)).toEqual({ error: "invalid" });
  expect(berlinToday(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12-01");

  const memory = new Map<string, string>();
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
  };
  const start = 1_000_000;
  expect(readAdminIdle(storage, start).expired).toBe(false);
  touchAdminIdle(storage, start);
  expect(readAdminIdle(storage, start + ADMIN_IDLE_MS - 1).expired).toBe(false);
  expect(readAdminIdle(storage, start + ADMIN_IDLE_MS).expired).toBe(true);
  expect(formatIdleRemaining(60_000, "de")).toBe("noch 1 Minute");
  expect(formatIdleRemaining(120_000, "en")).toBe("2 minutes left");
  clearAdminIdle(storage);
  expect(memory.size).toBe(0);
});

test("admin links, robots and the literal public env stay free of secrets", () => {
  expect(adminHref("de", "")).toBe("/de/admin/");
  expect(adminHref("en", "/emporobot")).toBe("/emporobot/en/admin/");
  expect(adminRobots).toEqual({ index: false, follow: false });
  expect(ADMIN_ROBOTS_DISALLOW).toEqual(["/admin", "/*/admin"]);
  expect(isAdminSitemapCandidate("/admin")).toBe(true);
  expect(isAdminSitemapCandidate("/de/admin")).toBe(true);
  expect(isAdminSitemapCandidate("/suche")).toBe(false);

  const env = readFileSync("src/lib/admin/env.ts", "utf8");
  expect(env).toContain("env ? env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL");
  expect(env).toContain("env ? env.NEXT_PUBLIC_SUPABASE_ANON_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY");
  expect(readAdminPublicEnv({})).toBeNull();
  expect(readAdminPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: " https://example.supabase.co ", NEXT_PUBLIC_SUPABASE_ANON_KEY: " sb_publishable_example " })).toEqual({
    url: "https://example.supabase.co",
    anonKey: "sb_publishable_example",
  });

  const page = readFileSync("src/app/(site)/[locale]/admin/page.tsx", "utf8");
  expect(page).toContain("robots: adminRobots");
  const joined = [
    "src/lib/admin",
    "src/components/admin",
    "src/styles/admin.css",
    "src/app/(site)/[locale]/admin/page.tsx",
  ].map((file) => file);
  const texts = [
    readFileSync("src/styles/admin.css", "utf8"),
    readFileSync("src/app/(site)/[locale]/admin/page.tsx", "utf8"),
    ...files("src/lib/admin"),
    ...files("src/components/admin"),
  ].join("\n");
  expect(texts).not.toMatch(/Demnächst|Coming soon|in Kürze|Youssef|Krämer|FANUC|hidro@/i);
  expect(texts).not.toContain("Not yet available");
  expect(texts).toContain("Not available yet");
  expect(texts).not.toMatch(/sb_secret_|service_role/);
  expect(texts).not.toMatch(/plausible|posthog|fonts\.google|cdn/i);
  expect(joined).toBeTruthy();
  expect(readFileSync("src/styles/admin.css", "utf8")).toMatch(/\.admin-app \.nav-off[\s\S]*opacity:\s*1/);
  expect(readFileSync("src/styles/admin.css", "utf8")).not.toMatch(/\.nav-off[^{]*\{[^}]*opacity:\s*0?\.[0-9]/);
  for (const hue of hues(readFileSync("src/styles/admin.css", "utf8"))) {
    expect(hue <= 170 || hue >= 300).toBe(true);
  }
});

function files(dir: string) {
  return readdirSync(dir)
    .filter((name) => (name.endsWith(".ts") || name.endsWith(".tsx")) && !name.includes(".test."))
    .map((name) => readFileSync(path.join(dir, name), "utf8"));
}

function hues(css: string) {
  const found: number[] = [];
  for (const match of css.matchAll(/#([0-9a-fA-F]{6})\b/g)) {
    const hue = hexHue(match[1]!);
    if (hue != null) found.push(hue);
  }
  return found;
}

function hexHue(hex: string) {
  const channels = [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const max = Math.max(...channels);
  const min = Math.min(...channels);
  if (max - min < 0.08) return null;
  const [r, g, b] = channels as [number, number, number];
  const d = max - min;
  const hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (hue * 60 + 360) % 360;
}

function chain() {
  const query = {
    gte: () => query,
    lte: () => query,
    eq: () => query,
    is: () => query,
    in: () => query,
    order: () => query,
    range: async () => ({ data: [], error: null }),
  };
  return query;
}

function fakeDb(): AdminDatabase & { passwordOk: boolean; codeOk: boolean; level: string | null; factorId: string | null; admin: boolean; owner: boolean } {
  const state = {
    passwordOk: false,
    codeOk: false,
    level: null as string | null,
    factorId: null as string | null,
    admin: false,
    owner: false,
    signedIn: false,
    email: null as string | null,
  };
  const db = Object.assign(state, {
    auth: {
      getSession: async () => ({ data: { session: state.signedIn ? { user: { email: state.email } } : null }, error: null }),
      signInWithPassword: async () => {
        if (!state.passwordOk) return { error: { message: "Invalid login credentials", status: 400 } };
        state.signedIn = true;
        state.email = "a@example.com";
        return { error: null };
      },
      signOut: async () => {
        state.signedIn = false;
        return { error: null };
      },
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: state.level }, error: null }),
        listFactors: async () => ({ data: { totp: state.factorId ? [{ id: state.factorId, status: "verified" }] : [] }, error: null }),
        challenge: async () => ({ data: { id: "challenge-1" }, error: null }),
        verify: async ({ code }: { factorId: string; challengeId: string; code: string }) => {
          if (!state.codeOk || code !== "123456") return { error: { message: "Invalid TOTP", status: 400 } };
          state.level = "aal2";
          return { error: null };
        },
      },
    },
    rpc: async (fn: string) => ({ data: fn === "is_admin" ? state.admin : fn === "has_role" ? state.owner : null, error: null }),
    from: () => ({
      select: () => chain(),
    }),
  });
  return db;
}
