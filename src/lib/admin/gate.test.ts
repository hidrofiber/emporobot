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
    staff: "none",
    staffError: false,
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
    kind: "not-admin",
    email: "a@example.com",
  });
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal1", staff: "owner", email: "a@example.com" }))).toEqual({
    kind: "needs-enroll",
    email: "a@example.com",
  });
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal1", staff: "admin", factorId: "factor-1" })).kind).toBe("totp");
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal1", staff: "owner", staffError: true })).kind).toBe("unreachable");
  expect(phaseFromEntry(snapshot({ signedIn: true, assurance: "aal1", staff: "owner", factorError: true })).kind).toBe("unreachable");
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
  expect((await api.signIn("a@example.com", "secret")).kind).toBe("not-admin");
  expect(db.enrollCalls).toBe(0);
  db.staff = "owner";
  expect((await api.signIn("a@example.com", "secret")).kind).toBe("needs-enroll");
  db.factors = [{ id: "factor-1", status: "verified" }];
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

test("invite and recovery links set a password, then open totp setup only for staff", async () => {
  const invite = fakeDb();
  invite.staff = "owner";
  const api = createAdminApiFrom(invite);
  const setup = await api.consumeLink({
    kind: "implicit",
    accessToken: "access-token",
    refreshToken: "refresh-token",
    type: "invite",
  });
  expect(setup).toMatchObject({ kind: "set-password", error: null });
  expect(invite.setSessionCalls).toBe(1);
  expect(invite.signOutCalls).toBe(0);
  expect(invite.enrollCalls).toBe(0);

  expect(await api.setPassword("short-pass", "short-pass")).toMatchObject({ kind: "set-password", error: "short" });
  expect(await api.setPassword("long-enough-pw", "other-password")).toMatchObject({ kind: "set-password", error: "mismatch" });
  expect(invite.updatedPassword).toBeNull();

  const enrolled = await api.setPassword("long-enough-pw", "long-enough-pw");
  expect(invite.updatedPassword).toBe("long-enough-pw");
  expect(enrolled).toMatchObject({
    kind: "enroll-2fa",
    qrCode: "data:image/svg+xml;utf-8,%3Csvg%3E%3C/svg%3E",
    secret: "NB2W45DFOIZA",
    invalid: false,
  });
  if (enrolled.kind !== "enroll-2fa") return;
  expect(invite.enrollCalls).toBe(1);

  const invalid = await api.confirmEnroll(enrolled.factorId, "000000", enrolled.email, enrolled.qrCode, enrolled.secret);
  expect(invalid).toMatchObject({ kind: "enroll-2fa", invalid: true, secret: enrolled.secret });
  expect(invite.verifyCalls).toBe(1);

  invite.codeOk = true;
  invite.admin = true;
  invite.owner = true;
  expect(await api.confirmEnroll(enrolled.factorId, "123456", enrolled.email, enrolled.qrCode, enrolled.secret)).toMatchObject({
    kind: "ready",
    role: "owner",
  });

  const recovery = fakeDb();
  recovery.staff = "admin";
  recovery.factors = [{ id: "factor-kept", status: "verified" }];
  const recoveryApi = createAdminApiFrom(recovery);
  expect(await recoveryApi.consumeLink({ kind: "pkce", code: "pkce-code", type: "recovery" })).toMatchObject({ kind: "set-password" });
  expect(recovery.exchangedCode).toBe("pkce-code");
  expect(await recoveryApi.setPassword("long-enough-pw", "long-enough-pw")).toMatchObject({ kind: "totp", factorId: "factor-kept" });
  expect(recovery.enrollCalls).toBe(0);

  const event = fakeDb();
  event.staff = "owner";
  event.recoveryOnExchange = true;
  const eventApi = createAdminApiFrom(event);
  expect(await eventApi.consumeLink({ kind: "pkce", code: "bare-code", type: "email_change" })).toMatchObject({ kind: "set-password" });

  const magic = fakeDb();
  magic.staff = "owner";
  const magicApi = createAdminApiFrom(magic);
  expect((await magicApi.consumeLink({ kind: "pkce", code: "magic-code", type: "magiclink" })).kind).toBe("needs-enroll");
  expect(magic.updatedPassword).toBeNull();

  const expired = fakeDb();
  expired.sessionOk = false;
  const expiredApi = createAdminApiFrom(expired);
  expect((await expiredApi.consumeLink({ kind: "implicit", accessToken: "old", refreshToken: "old", type: "recovery" })).kind).toBe("link-error");
  expect((await expiredApi.consumeLink({ kind: "pkce", code: "old-code", type: "invite" })).kind).toBe("link-error");
  expect((await expiredApi.consumeLink({ kind: "error" })).kind).toBe("link-error");
  expect(expired.enrollCalls).toBe(0);
  expect(expired.signOutCalls).toBe(0);

  const stranger = fakeDb();
  stranger.staff = "none";
  stranger.signedIn = true;
  stranger.level = "aal1";
  const strangerApi = createAdminApiFrom(stranger);
  expect((await strangerApi.consumeLink({ kind: "implicit", accessToken: "access-token", refreshToken: "refresh-token", type: "invite" })).kind).toBe("not-admin");
  expect(stranger.signOutCalls).toBe(1);
  expect(stranger.signedIn).toBe(false);
  stranger.signedIn = true;
  const pkceStranger = fakeDb();
  pkceStranger.staff = "none";
  expect((await createAdminApiFrom(pkceStranger).consumeLink({ kind: "pkce", code: "pkce-code", type: "invite" })).kind).toBe("not-admin");
  expect(pkceStranger.signOutCalls).toBe(1);
  expect(pkceStranger.signedIn).toBe(false);
  expect((await strangerApi.beginEnroll()).kind).toBe("not-admin");
  expect(await strangerApi.setPassword("long-enough-pw", "long-enough-pw")).toMatchObject({ kind: "not-admin" });
  expect(await strangerApi.confirmEnroll("factor-new", "123456", null, "data:image/svg+xml,x", "SECRET")).toMatchObject({ kind: "not-admin" });
  expect(stranger.enrollCalls).toBe(0);
  expect(stranger.verifyCalls).toBe(0);
  expect(stranger.updatedPassword).toBeNull();
  expect(stranger.listCalls).toBe(0);
});

test("totp enrollment clears an unverified factor and retries a friendly-name clash", async () => {
  const db = fakeDb();
  db.signedIn = true;
  db.level = "aal1";
  db.staff = "owner";
  db.factors = [{ id: "stale-factor", status: "unverified", friendly_name: "Emporobot Admin" }];
  db.enrollFailFirst = true;
  const api = createAdminApiFrom(db);
  const phase = await api.beginEnroll();
  expect(phase).toMatchObject({
    kind: "enroll-2fa",
    factorId: "factor-new",
    qrCode: "data:image/svg+xml;utf-8,%3Csvg%3E%3C/svg%3E",
    secret: "NB2W45DFOIZA",
  });
  expect(db.unenrollIds).toContain("stale-factor");
  expect(db.enrollCalls).toBe(2);
  expect(db.factors.some((factor) => factor.id === "stale-factor")).toBe(false);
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
  expect(texts).not.toMatch(/qrserver|chart\.googleapis|goqr\.me/i);
  expect(texts).toContain("updateUser({ password })");
  expect(texts).toContain("exchangeCodeForSession");
  expect(texts).toContain("Emporobot Admin");
  expect(joined).toBeTruthy();
  const css = readFileSync("src/styles/admin.css", "utf8");
  expect(css).toMatch(/\.admin-app \.nav-off[\s\S]*opacity:\s*1/);
  expect(css).not.toMatch(/\.nav-off[^{]*\{[^}]*opacity:\s*0?\.[0-9]/);
  expect(css).toContain("overflow-x: clip");
  const white = `#${"ffffff"}`;
  expect(css).toContain(`.qr-well`);
  expect(css).toContain(`background: ${white}`);
  expect(css).toMatch(/\.otp[\s\S]*minmax\(0,\s*1fr\)/);
  for (const hue of hues(css)) {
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

type Factor = { id: string; status: string; friendly_name?: string | null };

function chainFor(table: string, state: { staff: "owner" | "admin" | "none"; roleError: boolean }) {
  const query = {
    gte: () => query,
    lte: () => query,
    eq: () => query,
    is: () => query,
    in: () => query,
    order: () => query,
    range: async () => {
      if (table !== "user_roles") return { data: [], error: null };
      if (state.roleError) return { data: null, error: { message: "role", status: 0 } };
      return { data: state.staff === "none" ? [] : [{ role: state.staff }], error: null };
    },
  };
  return query;
}

function fakeDb(): AdminDatabase & {
  passwordOk: boolean;
  codeOk: boolean;
  level: string | null;
  factors: Factor[];
  admin: boolean;
  owner: boolean;
  staff: "owner" | "admin" | "none";
  roleError: boolean;
  enrollCalls: number;
  enrollFailFirst: boolean;
  unenrollIds: string[];
  updatedPassword: string | null;
  passwordUpdateOk: boolean;
  sessionOk: boolean;
  setSessionCalls: number;
  signOutCalls: number;
  exchangedCode: string | null;
  recoveryOnExchange: boolean;
  listCalls: number;
  verifyCalls: number;
  signedIn: boolean;
} {
  const state = {
    passwordOk: false,
    codeOk: false,
    level: null as string | null,
    factors: [] as Factor[],
    admin: false,
    owner: false,
    signedIn: false,
    email: null as string | null,
    staff: "none" as "owner" | "admin" | "none",
    roleError: false,
    enrollCalls: 0,
    enrollFailFirst: false,
    unenrollIds: [] as string[],
    updatedPassword: null as string | null,
    passwordUpdateOk: true,
    sessionOk: true,
    setSessionCalls: 0,
    signOutCalls: 0,
    exchangedCode: null as string | null,
    recoveryOnExchange: false,
    listeners: [] as ((event: string) => void)[],
    listCalls: 0,
    verifyCalls: 0,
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
        state.signOutCalls += 1;
        state.signedIn = false;
        return { error: null };
      },
      setSession: async () => {
        state.setSessionCalls += 1;
        if (!state.sessionOk) return { error: { message: "expired", status: 400 } };
        state.signedIn = true;
        state.email = "a@example.com";
        if (!state.level) state.level = "aal1";
        return { error: null };
      },
      exchangeCodeForSession: async (code: string) => {
        state.exchangedCode = code;
        if (!state.sessionOk) return { error: { message: "expired", status: 400 } };
        state.signedIn = true;
        state.email = "a@example.com";
        if (!state.level) state.level = "aal1";
        if (state.recoveryOnExchange) {
          for (const listener of [...state.listeners]) listener("PASSWORD_RECOVERY");
        }
        return { error: null };
      },
      updateUser: async (attributes: { password: string }) => {
        if (!state.passwordUpdateOk) return { error: { message: "weak", status: 422 } };
        state.updatedPassword = attributes.password;
        return { error: null };
      },
      onAuthStateChange: (callback: (event: string) => void) => {
        state.listeners.push(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                state.listeners = state.listeners.filter((item) => item !== callback);
              },
            },
          },
        };
      },
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: state.level }, error: null }),
        listFactors: async () => {
          state.listCalls += 1;
          return { data: { totp: state.factors }, error: null };
        },
        enroll: async () => {
          state.enrollCalls += 1;
          if (state.enrollFailFirst) {
            state.enrollFailFirst = false;
            return { data: null, error: { message: "friendly name already exists", status: 422 } };
          }
          const factor = { id: "factor-new", status: "unverified", friendly_name: "Emporobot Admin" };
          state.factors = [...state.factors.filter((item) => item.status === "verified"), factor];
          return {
            data: { id: factor.id, totp: { qr_code: "data:image/svg+xml;utf-8,%3Csvg%3E%3C/svg%3E", secret: "NB2W45DFOIZA" } },
            error: null,
          };
        },
        unenroll: async ({ factorId }: { factorId: string }) => {
          state.unenrollIds.push(factorId);
          state.factors = state.factors.filter((factor) => factor.id !== factorId);
          return { error: null };
        },
        challenge: async () => ({ data: { id: "challenge-1" }, error: null }),
        verify: async ({ factorId, code }: { factorId: string; challengeId: string; code: string }) => {
          state.verifyCalls += 1;
          if (!state.codeOk || code !== "123456") return { error: { message: "Invalid TOTP", status: 400 } };
          state.level = "aal2";
          state.factors = state.factors.map((factor) => (factor.id === factorId ? { ...factor, status: "verified" } : factor));
          return { error: null };
        },
      },
    },
    rpc: async (fn: string) => ({ data: fn === "is_admin" ? state.admin : fn === "has_role" ? state.owner : null, error: null }),
    from: (table: string) => ({
      select: () => chainFor(table, state),
    }),
  });
  return db;
}
