import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyRow, FunnelRow } from "./analytics";
import { classifyAuthFailure, phaseFromEntry, type AdminPhase, type AssuranceLevel, type EntrySnapshot } from "./gate";
import type { DateRange } from "./dates";

type AuthError = { message: string; status?: number } | null;

export type AdminDatabase = {
  auth: {
    getSession(): Promise<{ data: { session: { user: { email?: string | null } } | null }; error: AuthError }>;
    signInWithPassword(credentials: { email: string; password: string }): Promise<{ error: AuthError }>;
    signOut(): Promise<{ error: AuthError }>;
    mfa: {
      getAuthenticatorAssuranceLevel(): Promise<{
        data: { currentLevel?: string | null } | null;
        error: AuthError;
      }>;
      listFactors(): Promise<{ data: { totp: { id: string; status: string }[] } | null; error: AuthError }>;
      challenge(args: { factorId: string }): Promise<{ data: { id: string } | null; error: AuthError }>;
      verify(args: { factorId: string; challengeId: string; code: string }): Promise<{ error: AuthError }>;
    };
  };
  rpc(fn: "is_admin" | "has_role", args?: { requested_role: string }): Promise<{ data: boolean | null; error: AuthError }>;
  from(table: "analytics_daily" | "analytics_funnel_daily" | "error_log"): TableQuery;
};

type TableQuery = {
  select(columns: string): {
    gte(column: string, value: string): FilterChain;
  };
};

type FilterChain = {
  lte(column: string, value: string): RangeChain;
  range(from: number, to: number): Promise<{ data: Record<string, unknown>[] | null; error: AuthError }>;
};

type RangeChain = {
  range(from: number, to: number): Promise<{ data: Record<string, unknown>[] | null; error: AuthError }>;
};

export type AdminApi = {
  readEntry(): Promise<AdminPhase>;
  signIn(email: string, password: string): Promise<AdminPhase>;
  verifyCode(factorId: string, code: string, email: string | null): Promise<AdminPhase>;
  signOut(): Promise<void>;
  loadDaily(range: DateRange): Promise<DailyRow[]>;
  loadFunnels(range: DateRange): Promise<FunnelRow[]>;
  loadErrors(sinceIso: string): Promise<{ count: number }[]>;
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
    signOut: async () => {
      await db.auth.signOut();
    },
    loadDaily: (range) => loadDaily(db, range),
    loadFunnels: (range) => loadFunnels(db, range),
    loadErrors: (sinceIso) => loadErrors(db, sinceIso),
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
  const challenge = await db.auth.mfa.challenge({ factorId });
  if (challenge.error || !challenge.data?.id) {
    if (challenge.error && classifyAuthFailure(challenge.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "totp", email, factorId, invalid: true };
  }
  const verified = await db.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
  if (verified.error) {
    if (classifyAuthFailure(verified.error) === "unreachable") return { kind: "unreachable" };
    return { kind: "totp", email, factorId, invalid: true };
  }
  return readEntry(db);
}

async function readEntry(db: AdminDatabase): Promise<AdminPhase> {
  const session = await db.auth.getSession();
  if (session.error) return { kind: "signed-out", notice: null };
  const email = session.data.session?.user.email ?? null;
  if (!session.data.session) return { kind: "signed-out", notice: null };
  const assurance = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  const factors = assurance.error || assurance.data?.currentLevel === "aal2" ? null : await db.auth.mfa.listFactors();
  let isAdmin: boolean | null = null;
  let isOwner = false;
  let adminError = false;
  if (!assurance.error && assurance.data?.currentLevel === "aal2") {
    const admin = await db.rpc("is_admin");
    const owner = await db.rpc("has_role", { requested_role: "owner" });
    adminError = Boolean(admin.error);
    isAdmin = admin.error ? null : admin.data === true;
    isOwner = !owner.error && owner.data === true;
  }
  const snapshot: EntrySnapshot = {
    signedIn: true,
    email,
    assurance: level(assurance.error ? null : assurance.data?.currentLevel),
    assuranceError: Boolean(assurance.error),
    factorId: factors?.data?.totp.find((factor) => factor.status === "verified")?.id ?? null,
    factorError: Boolean(factors?.error),
    isAdmin,
    adminError,
    isOwner,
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

async function loadErrors(db: AdminDatabase, sinceIso: string) {
  const rows = await pages((from, to) => db.from("error_log").select("count,last_seen_at").gte("last_seen_at", sinceIso).range(from, to));
  return rows.flatMap((row) => {
    const count = numberOrNull(row.count);
    return count == null ? [] : [{ count }];
  });
}

async function pages(load: RangeChain["range"] | FilterChain["range"]) {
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
