import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyRow, FunnelRow } from "./analytics";
import type { EventDailyRow, LiveSnapshot, PathEventRow, SearchDailyRow } from "./analytics-suite";
import { classifyAuthFailure, phaseFromEntry, type AdminPhase, type AssuranceLevel, type EntrySnapshot } from "./gate";
import type { DateRange } from "./dates";
import { ADMIN_TOTP_NAME, isOnboardingLink, staffRoleFromRows, validateNewPassword, type AuthLink } from "./onboarding";
import { mapOps, type AdminOps } from "./ops";
import { auditFromRow, errorFromRow, type AuditRow, type ErrorRow } from "./protocol";

type AuthError = { message: string; status?: number } | null;

type TotpFactor = { id: string; status: string; friendly_name?: string | null };

export type AdminDatabase = {
  auth: {
    getSession(): Promise<{ data: { session: { user: { id?: string; email?: string | null } } | null }; error: AuthError }>;
    signInWithPassword(credentials: { email: string; password: string }): Promise<{ error: AuthError }>;
    signOut(): Promise<{ error: AuthError }>;
    setSession(tokens: { access_token: string; refresh_token: string }): Promise<{ error: AuthError }>;
    exchangeCodeForSession(code: string): Promise<{ error: AuthError }>;
    updateUser(attributes: { password: string }): Promise<{ error: AuthError }>;
    onAuthStateChange(callback: (event: string) => void): { data: { subscription: { unsubscribe(): void } } };
    mfa: {
      getAuthenticatorAssuranceLevel(): Promise<{
        data: { currentLevel?: string | null } | null;
        error: AuthError;
      }>;
      listFactors(): Promise<{ data: { totp: TotpFactor[] } | null; error: AuthError }>;
      enroll(args: { factorType: "totp"; friendlyName: string }): Promise<{
        data: { id: string; totp?: { qr_code?: string; secret?: string } | null } | null;
        error: AuthError;
      }>;
      unenroll(args: { factorId: string }): Promise<{ error: AuthError }>;
      challenge(args: { factorId: string }): Promise<{ data: { id: string } | null; error: AuthError }>;
      verify(args: { factorId: string; challengeId: string; code: string }): Promise<{ error: AuthError }>;
    };
  };
  rpc(fn: string, args?: Record<string, unknown>): Promise<{ data: unknown; error: AuthError }>;
  from(table: string): { select(columns: string): AdminQuery };
};

type Page = { data: Record<string, unknown>[] | null; error: AuthError };

export type AdminQuery = {
  gte(column: string, value: string): AdminQuery;
  lte(column: string, value: string): AdminQuery;
  eq(column: string, value: string): AdminQuery;
  is(column: string, value: string | boolean | null): AdminQuery;
  in(column: string, values: string[]): AdminQuery;
  order(column: string, options?: { ascending?: boolean }): AdminQuery;
  range(from: number, to: number): Promise<Page>;
};

export type AdminApi = {
  readEntry(): Promise<AdminPhase>;
  signIn(email: string, password: string): Promise<AdminPhase>;
  verifyCode(factorId: string, code: string, email: string | null): Promise<AdminPhase>;
  consumeLink(link: AuthLink): Promise<AdminPhase>;
  setPassword(password: string, confirmation: string): Promise<AdminPhase>;
  beginEnroll(): Promise<AdminPhase>;
  confirmEnroll(factorId: string, code: string, email: string | null, qrCode: string, secret: string): Promise<AdminPhase>;
  signOut(): Promise<void>;
  loadDaily(range: DateRange): Promise<DailyRow[]>;
  loadFunnels(range: DateRange): Promise<FunnelRow[]>;
  loadEventDaily(range: DateRange): Promise<EventDailyRow[]>;
  loadSearchDaily(range: DateRange): Promise<SearchDailyRow[]>;
  loadPathDaily(range: DateRange): Promise<PathEventRow[]>;
  loadLive(): Promise<LiveSnapshot>;
  loadErrors(sinceIso: string): Promise<{ count: number }[]>;
  loadAudit(): Promise<AuditRow[]>;
  loadErrorLog(): Promise<ErrorRow[]>;
  loadOps(now?: number): Promise<AdminOps>;
  call(fn: string, args: Record<string, unknown>): Promise<unknown>;
};

const PAGE = 1000;

export function createAdminApi(client: SupabaseClient): AdminApi {
  return createAdminApiFrom(client as unknown as AdminDatabase);
}

export function createAdminApiFrom(db: AdminDatabase): AdminApi {
  return {
    readEntry: () => readEntry(db),
    signIn: (email, password) => signIn(db, email, password),
    verifyCode: (factorId, code, email) => verifyCode(db, factorId, code, email),
    consumeLink: (link) => consumeLink(db, link),
    setPassword: (password, confirmation) => setPassword(db, password, confirmation),
    beginEnroll: () => beginEnroll(db),
    confirmEnroll: (factorId, code, email, qrCode, secret) => confirmEnroll(db, factorId, code, email, qrCode, secret),
    signOut: async () => {
      await db.auth.signOut();
    },
    loadDaily: (range) => loadDaily(db, range),
    loadFunnels: (range) => loadFunnels(db, range),
    loadEventDaily: (range) => loadEventDaily(db, range),
    loadSearchDaily: (range) => loadSearchDaily(db, range),
    loadPathDaily: (range) => loadPathDaily(db, range),
    loadLive: () => loadLive(db),
    loadErrors: (sinceIso) => loadErrors(db, sinceIso),
    loadAudit: () => loadAudit(db),
    loadErrorLog: () => loadErrorLog(db),
    loadOps: (now) => loadOps(db, now),
    call: (fn, args) => callRpc(db, fn, args),
  };
}

async function signIn(db: AdminDatabase, email: string, password: string): Promise<AdminPhase> {
  const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (classifyAuthFailure(error) === "unreachable") return { kind: "unreachable" };
    return { kind: "password-error", email: email.trim() };
  }
  return readEntry(db);
}

async function verifyCode(db: AdminDatabase, factorId: string, code: string, email: string | null): Promise<AdminPhase> {
  const staff = await requireStaff(db);
  if (!staff.ok) return staff.phase;
  const shown = email ?? staff.email;
  const challenge = await db.auth.mfa.challenge({ factorId });
  if (challenge.error || !challenge.data?.id) {
    if (challenge.error && classifyAuthFailure(challenge.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "totp", email: shown, factorId, invalid: true };
  }
  const verified = await db.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
  if (verified.error) {
    if (classifyAuthFailure(verified.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "totp", email: shown, factorId, invalid: true };
  }
  return readEntry(db);
}

async function consumeLink(db: AdminDatabase, link: AuthLink): Promise<AdminPhase> {
  if (link.kind === "none") return readEntry(db);
  if (link.kind === "error") return { kind: "link-error" };
  if (link.kind === "implicit") {
    const session = await db.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken });
    if (session.error) return { kind: "link-error" };
    return releaseForeignSession(db, await passwordGate(db));
  }
  let recovery = false;
  const subscription = db.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") recovery = true;
  });
  try {
    const exchanged = await db.auth.exchangeCodeForSession(link.code);
    if (exchanged.error) return { kind: "link-error" };
  } finally {
    subscription.data.subscription.unsubscribe();
  }
  const next = !isOnboardingLink(link.type, recovery) ? await readEntry(db) : await passwordGate(db);
  return releaseForeignSession(db, next);
}

/** Eine übernommene Sitzung ohne Admin-Rolle darf nicht im Client liegen bleiben. */
async function releaseForeignSession(db: AdminDatabase, phase: AdminPhase): Promise<AdminPhase> {
  if (phase.kind !== "not-admin") return phase;
  try {
    await db.auth.signOut();
  } catch {
    // Die Ablehnung bleibt sichtbar, auch wenn die Abmeldung nicht antwortet.
  }
  return phase;
}

async function setPassword(db: AdminDatabase, password: string, confirmation: string): Promise<AdminPhase> {
  const staff = await requireStaff(db);
  if (!staff.ok) return staff.phase;
  const invalid = validateNewPassword(password, confirmation);
  if (invalid) return { kind: "set-password", email: staff.email, error: invalid };
  const updated = await db.auth.updateUser({ password });
  if (updated.error) {
    if (classifyAuthFailure(updated.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "set-password", email: staff.email, error: "failed" };
  }
  return nextFactorStep(db, staff.email);
}

async function beginEnroll(db: AdminDatabase): Promise<AdminPhase> {
  const staff = await requireStaff(db);
  if (!staff.ok) return staff.phase;
  const listed = await db.auth.mfa.listFactors();
  if (listed.error) return { kind: "unreachable" };
  const totp = listed.data?.totp ?? [];
  const verified = totp.find((factor) => factor.status === "verified");
  if (verified) return { kind: "totp", email: staff.email, factorId: verified.id, invalid: false };
  await unenrollUnverified(db, totp);
  const enrolled = await enrollAdminTotp(db);
  if (!enrolled) return { kind: "unreachable" };
  return {
    kind: "enroll-2fa",
    email: staff.email,
    factorId: enrolled.id,
    qrCode: enrolled.qrCode,
    secret: enrolled.secret,
    invalid: false,
  };
}

async function confirmEnroll(
  db: AdminDatabase,
  factorId: string,
  code: string,
  email: string | null,
  qrCode: string,
  secret: string,
): Promise<AdminPhase> {
  const staff = await requireStaff(db);
  if (!staff.ok) return staff.phase;
  const challenge = await db.auth.mfa.challenge({ factorId });
  if (challenge.error || !challenge.data?.id) {
    if (challenge.error && classifyAuthFailure(challenge.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "enroll-2fa", email: email ?? staff.email, factorId, qrCode, secret, invalid: true };
  }
  const verified = await db.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
  if (verified.error) {
    if (classifyAuthFailure(verified.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "enroll-2fa", email: email ?? staff.email, factorId, qrCode, secret, invalid: true };
  }
  return readEntry(db);
}

async function passwordGate(db: AdminDatabase): Promise<AdminPhase> {
  const staff = await requireStaff(db);
  if (!staff.ok) return staff.phase.kind === "signed-out" ? { kind: "link-error" } : staff.phase;
  return { kind: "set-password", email: staff.email, error: null };
}

async function nextFactorStep(db: AdminDatabase, email: string | null): Promise<AdminPhase> {
  const staff = await requireStaff(db);
  if (!staff.ok) return staff.phase;
  const listed = await db.auth.mfa.listFactors();
  if (listed.error) return { kind: "unreachable" };
  const verified = listed.data?.totp?.find((factor) => factor.status === "verified");
  if (verified) return { kind: "totp", email, factorId: verified.id, invalid: false };
  return beginEnroll(db);
}

async function enrollAdminTotp(db: AdminDatabase): Promise<{ id: string; qrCode: string; secret: string } | null> {
  let enrolled = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: ADMIN_TOTP_NAME });
  if (!usableEnroll(enrolled)) {
    const again = await db.auth.mfa.listFactors();
    await unenrollUnverified(db, again.data?.totp ?? []);
    enrolled = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: ADMIN_TOTP_NAME });
  }
  return usableEnroll(enrolled);
}

function usableEnroll(result: {
  data: { id: string; totp?: { qr_code?: string; secret?: string } | null } | null;
  error: AuthError;
}): { id: string; qrCode: string; secret: string } | null {
  const qrCode = result.data?.totp?.qr_code ?? "";
  const secret = result.data?.totp?.secret ?? "";
  if (result.error || !result.data?.id || !qrCode || !secret) return null;
  return { id: result.data.id, qrCode, secret };
}

async function unenrollUnverified(db: AdminDatabase, factors: TotpFactor[]) {
  for (const factor of factors) {
    if (factor.status === "verified") continue;
    await db.auth.mfa.unenroll({ factorId: factor.id });
  }
}

type StaffGate = { ok: true; email: string | null; role: "owner" | "admin" } | { ok: false; phase: AdminPhase };

/** Rolle aus der eigenen user_roles-Zeile. is_admin() ist vor aal2 immer falsch. */
async function requireStaff(db: AdminDatabase): Promise<StaffGate> {
  const session = await db.auth.getSession();
  if (session.error || !session.data.session) return { ok: false, phase: { kind: "signed-out", notice: null } };
  const email = session.data.session.user.email ?? null;
  const staff = await readStaff(db);
  if (staff.error) return { ok: false, phase: { kind: "unreachable" } };
  if (staff.role !== "owner" && staff.role !== "admin") return { ok: false, phase: { kind: "not-admin", email } };
  return { ok: true, email, role: staff.role };
}

async function readStaff(db: AdminDatabase): Promise<{ role: "owner" | "admin" | "none"; error: boolean }> {
  const result = await db.from("user_roles").select("role").in("role", ["owner", "admin"]).range(0, 20);
  if (result.error) return { role: "none", error: true };
  const rows = Array.isArray(result.data) ? result.data : [];
  return { role: staffRoleFromRows(rows), error: false };
}

async function readEntry(db: AdminDatabase): Promise<AdminPhase> {
  const session = await db.auth.getSession();
  if (session.error) return { kind: "signed-out", notice: null };
  const email = session.data.session?.user.email ?? null;
  const userId = session.data.session?.user.id ?? null;
  if (!session.data.session) return { kind: "signed-out", notice: null };
  const assurance = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const current = assurance.error ? null : assurance.data?.currentLevel;
  let factors: { data: { totp: TotpFactor[] } | null; error: AuthError } | null = null;
  let staff: EntrySnapshot["staff"] = "none";
  let staffError = false;
  if (!assurance.error && current !== "aal2") {
    const role = await readStaff(db);
    staff = role.role;
    staffError = role.error;
    if (!role.error && role.role !== "none") factors = await db.auth.mfa.listFactors();
  }
  let isAdmin: boolean | null = null;
  let isOwner = false;
  let adminError = false;
  if (!assurance.error && current === "aal2") {
    const admin = await db.rpc("is_admin");
    const owner = await db.rpc("has_role", { requested_role: "owner" });
    adminError = Boolean(admin.error);
    isAdmin = admin.error ? null : admin.data === true;
    isOwner = !owner.error && owner.data === true;
  }
  const snapshot: EntrySnapshot = {
    signedIn: true,
    email,
    assurance: level(current),
    assuranceError: Boolean(assurance.error),
    factorId: factors?.data?.totp?.find((factor) => factor.status === "verified")?.id ?? null,
    factorError: Boolean(factors?.error),
    staff,
    staffError,
    isAdmin,
    adminError,
    isOwner,
    userId,
  };
  return phaseFromEntry(snapshot);
}

function level(value: string | null | undefined): AssuranceLevel {
  if (value === "aal1" || value === "aal2") return value;
  return null;
}

async function loadDaily(db: AdminDatabase, range: DateRange): Promise<DailyRow[]> {
  const rows = await pages((from, to) =>
    db.from("analytics_daily").select("day,dimension,value,pageviews,visitors").gte("day", range.from).lte("day", range.to).range(from, to),
  );
  return rows.flatMap((row) => {
    const day = typeof row.day === "string" ? row.day.slice(0, 10) : "";
    const dimension = typeof row.dimension === "string" ? row.dimension : "";
    const value = typeof row.value === "string" ? row.value : "";
    const pageviews = numberOrNull(row.pageviews);
    const visitors = numberOrNull(row.visitors);
    if (!day || !dimension || !value || pageviews == null || visitors == null) return [];
    return [{ day, dimension, value, pageviews, visitors }];
  });
}

async function loadFunnels(db: AdminDatabase, range: DateRange): Promise<FunnelRow[]> {
  const rows = await pages((from, to) =>
    db.from("analytics_funnel_daily").select("day,funnel,step,visitors").gte("day", range.from).lte("day", range.to).range(from, to),
  );
  return rows.flatMap((row) => {
    const day = typeof row.day === "string" ? row.day.slice(0, 10) : "";
    const funnel = typeof row.funnel === "string" ? row.funnel : "";
    const step = typeof row.step === "string" ? row.step : "";
    const visitors = numberOrNull(row.visitors);
    if (!day || !funnel || !step || visitors == null) return [];
    return [{ day, funnel, step, visitors }];
  });
}

async function loadEventDaily(db: AdminDatabase, range: DateRange): Promise<EventDailyRow[]> {
  const rows = await pages((from, to) =>
    db.from("analytics_event_daily").select("day,event,events,visitors,last_ts").gte("day", range.from).lte("day", range.to).range(from, to),
  );
  return rows.flatMap((row) => {
    const day = typeof row.day === "string" ? row.day.slice(0, 10) : "";
    const event = typeof row.event === "string" ? row.event : "";
    const events = numberOrNull(row.events);
    const visitors = numberOrNull(row.visitors);
    if (!day || !event || events == null || visitors == null) return [];
    const lastTs = typeof row.last_ts === "string" ? row.last_ts : null;
    return [{ day, event, events, visitors, lastTs }];
  });
}

async function loadSearchDaily(db: AdminDatabase, range: DateRange): Promise<SearchDailyRow[]> {
  const rows = await pages((from, to) =>
    db
      .from("analytics_search_daily")
      .select("day,term,searches,visitors,result_sum,measured,zero_searches")
      .gte("day", range.from)
      .lte("day", range.to)
      .range(from, to),
  );
  return rows.flatMap((row) => {
    const day = typeof row.day === "string" ? row.day.slice(0, 10) : "";
    const term = typeof row.term === "string" ? row.term : "";
    const searches = numberOrNull(row.searches);
    const visitors = numberOrNull(row.visitors);
    const resultSum = numberOrNull(row.result_sum);
    const measured = numberOrNull(row.measured);
    const zeroSearches = numberOrNull(row.zero_searches);
    if (!day || !term || searches == null || visitors == null || resultSum == null || measured == null || zeroSearches == null) return [];
    return [{ day, term, searches, visitors, resultSum, measured, zeroSearches }];
  });
}

async function loadPathDaily(db: AdminDatabase, range: DateRange): Promise<PathEventRow[]> {
  const rows = await pages((from, to) =>
    db.from("analytics_event_path_daily").select("day,event,path,events,visitors").gte("day", range.from).lte("day", range.to).range(from, to),
  );
  return rows.flatMap((row) => {
    const day = typeof row.day === "string" ? row.day.slice(0, 10) : "";
    const event = typeof row.event === "string" ? row.event : "";
    const path = typeof row.path === "string" ? row.path : "";
    const events = numberOrNull(row.events);
    const visitors = numberOrNull(row.visitors);
    if (!day || !event || !path || events == null || visitors == null) return [];
    return [{ day, event, path, events, visitors }];
  });
}

async function loadLive(db: AdminDatabase): Promise<LiveSnapshot> {
  const data = await callRpc(db, "admin_analytics_live", {});
  const row = asRecord(data);
  const active5 = numberOrNull(row?.active_5min);
  const active15 = numberOrNull(row?.active_15min);
  const asOf = typeof row?.as_of === "string" ? row.as_of : "";
  if (!row || active5 == null || active15 == null || !asOf) throw new Error("admin-read-failed");
  const lastSeen: Record<string, string> = {};
  const seen = asRecord(row.last_seen);
  if (seen) {
    for (const [key, value] of Object.entries(seen)) {
      if (typeof value === "string" && value) lastSeen[key] = value;
    }
  }
  return { active5, active15, asOf, lastSeen };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

async function loadErrors(db: AdminDatabase, sinceIso: string) {
  const rows = await pages((from, to) =>
    db.from("error_log").select("count,last_seen_at,resolved_at").is("resolved_at", null).gte("last_seen_at", sinceIso).range(from, to),
  );
  return rows.flatMap((row) => {
    const count = numberOrNull(row.count);
    return count == null ? [] : [{ count }];
  });
}

async function loadAudit(db: AdminDatabase): Promise<AuditRow[]> {
  const rows = await pages((from, to) =>
    db
      .from("admin_audit_log")
      .select("id,at,actor_id,actor_aal,action,target_table,target_id,before,after,reason")
      .order("at", { ascending: false })
      .range(from, to),
  );
  return rows.flatMap((row) => {
    const mapped = auditFromRow(row);
    return mapped ? [mapped] : [];
  });
}

async function loadErrorLog(db: AdminDatabase): Promise<ErrorRow[]> {
  const rows = await pages((from, to) =>
    db
      .from("error_log")
      .select("id,at,last_seen_at,source,level,code,message,path,release,fingerprint,count,resolved_at,resolved_note")
      .order("last_seen_at", { ascending: false })
      .range(from, to),
  );
  return rows.flatMap((row) => {
    const mapped = errorFromRow(row);
    return mapped ? [mapped] : [];
  });
}

async function loadOps(db: AdminDatabase, now = Date.now()): Promise<AdminOps> {
  const [signups, profiles, states, roles, listings, reviews, requests, reports, pending] = await Promise.all([
    pages((from, to) => db.from("waitlist_signups").select("id,email,locale,status,doi_state,source,consent_at,confirmed_at,created_at").order("created_at", { ascending: false }).range(from, to)),
    pages((from, to) => db.from("profiles").select("id,display_name,seller_type,country,locale,role,created_at").order("created_at", { ascending: false }).range(from, to)),
    pages((from, to) => db.from("account_states").select("user_id,status,merchant_verified_at").range(from, to)),
    pages((from, to) => db.from("user_roles").select("user_id,role").range(from, to)),
    pages((from, to) => db.from("listings").select("id,seller_id,title,status,location_country,location_city,price_amount_minor,price_currency,offer_type,condition_code,known_defects,self_disclosure_confirmed,created_at").range(from, to)),
    pages((from, to) => db.from("listing_reviews").select("id,listing_id,reason,status,opened_at,decision_reason").order("opened_at", { ascending: false }).range(from, to)),
    pages((from, to) => db.from("purchase_requests").select("id,listing_id,buyer_id,created_at").range(from, to)),
    pages((from, to) => db.from("content_reports").select("id,created_at,listing_id,subject,statement,reporter_name,reporter_email,good_faith,urgent,status,decision_reason").order("created_at", { ascending: false }).range(from, to)),
    pages((from, to) => db.from("admin_pending_actions").select("id,actor_id,action,target_id,reason,confirm_after,status").eq("status", "pending").range(from, to)),
  ]);
  return mapOps({ signups, profiles, states, roles, listings, reviews, requests, reports, pending }, now);
}

async function callRpc(db: AdminDatabase, fn: string, args: Record<string, unknown>) {
  const result = await db.rpc(fn, args);
  if (result.error) throw new Error(result.error.message || "admin-action-failed");
  return result.data;
}

async function pages(load: AdminQuery["range"]) {
  const rows: Record<string, unknown>[] = [];
  for (let start = 0; start < 20_000; start += PAGE) {
    const result = await load(start, start + PAGE - 1);
    if (result.error) throw new Error("admin-read-failed");
    const batch = result.data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  return rows;
}

function numberOrNull(value: unknown) {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(number) ? number : null;
}
