import type { AnalyticsRecord, StoredError } from "./constants";
import { nextUtcDay } from "./day";
import type { ErrorLogStore } from "./handle-log-error";

export type ServiceConfig = {
  url: string;
  serviceRoleKey: string;
  fetchImpl?: typeof fetch;
};

export function serviceConfigFromEnv(read: (name: string) => string | undefined): ServiceConfig | null {
  const url = read("SUPABASE_URL")?.trim() ?? "";
  const serviceRoleKey = read("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";
  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey };
}

export async function rotateAnalyticsSalt(config: ServiceConfig, day: string): Promise<string> {
  const response = await call(config, "/rpc/rotate_analytics_salt", { p_day: day });
  const text = (await response.text()).trim();
  const salt = text.startsWith('"') ? (JSON.parse(text) as unknown) : text;
  if (typeof salt !== "string" || !salt) throw new Error("salt_failed");
  return salt;
}

export async function recordAnalyticsEvent(config: ServiceConfig, event: AnalyticsRecord): Promise<boolean> {
  const response = await call(config, "/rpc/record_analytics_event", event);
  const text = (await response.text()).trim();
  if (text === "true") return true;
  if (text === "false") return false;
  throw new Error("record_failed");
}

export function createErrorLogStore(config: ServiceConfig): ErrorLogStore {
  return {
    async findToday(fingerprint, day) {
      const url = new URL(rest(config, "/error_log"));
      url.searchParams.set("select", "id,count");
      url.searchParams.set("fingerprint", `eq.${fingerprint}`);
      url.searchParams.set("at", `gte.${day}T00:00:00.000Z`);
      url.searchParams.append("at", `lt.${nextUtcDay(day)}T00:00:00.000Z`);
      url.searchParams.set("order", "at.desc");
      url.searchParams.set("limit", "1");
      const response = await callUrl(config, url, { method: "GET" });
      const rows = (await response.json()) as { id?: unknown; count?: unknown }[];
      if (!Array.isArray(rows)) throw new Error("db_failed");
      const row = rows[0];
      if (!row || typeof row.id !== "string") return null;
      const count = typeof row.count === "number" ? row.count : Number(row.count);
      if (!Number.isInteger(count) || count < 1) return null;
      return { id: row.id, count };
    },
    async insert(row, at) {
      await call(config, "/error_log", errorInsert(row, at), "return=minimal");
    },
    async bump(id, count, lastSeenAt) {
      const url = new URL(rest(config, "/error_log"));
      url.searchParams.set("id", `eq.${id}`);
      await callUrl(config, url, {
        method: "PATCH",
        body: JSON.stringify({ count, last_seen_at: lastSeenAt }),
        prefer: "return=minimal",
      });
    },
  };
}

function errorInsert(row: StoredError, at: string): Record<string, string | number | null> {
  return {
    source: row.source,
    level: row.level,
    code: row.code,
    message: row.message,
    path: row.path,
    release: row.release,
    fingerprint: row.fingerprint,
    count: 1,
    at,
    last_seen_at: at,
  };
}

async function call(config: ServiceConfig, path: string, body: unknown, prefer?: string): Promise<Response> {
  return callUrl(config, rest(config, path), {
    method: "POST",
    body: JSON.stringify(body),
    prefer,
  });
}

async function callUrl(
  config: ServiceConfig,
  url: string | URL,
  init: { method: string; body?: string; prefer?: string },
): Promise<Response> {
  const headers = new Headers({
    accept: "application/json",
    apikey: config.serviceRoleKey,
    authorization: `Bearer ${config.serviceRoleKey}`,
  });
  if (init.body) headers.set("content-type", "application/json");
  if (init.prefer) headers.set("prefer", init.prefer);
  const response = await (config.fetchImpl ?? fetch)(url, {
    method: init.method,
    headers,
    body: init.body,
    cache: "no-store",
  });
  if (!response.ok) throw new Error("db_failed");
  return response;
}

function rest(config: ServiceConfig, path: string): string {
  return `${config.url.replace(/\/$/, "")}/rest/v1${path}`;
}
