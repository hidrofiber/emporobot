import { allowedOriginSet, allowedRequestOrigin } from "@/lib/analytics/origin";
import { readLimitedBody } from "@/lib/analytics/http";
import type { ServiceConfig } from "@/lib/analytics/service-role";

const ANONYMOUS_EMAIL = "anonymized@deleted.invalid";
const ANONYMOUS_NAME = "Anonym";

export type DeleteConfirmation = { confirm?: unknown; acknowledged?: unknown };

export function deleteConfirmationAccepted(body: DeleteConfirmation | null) {
  if (!body) return false;
  const confirm = typeof body.confirm === "string" ? body.confirm.trim() : "";
  return (confirm === "LÖSCHEN" || confirm === "DELETE") && body.acknowledged === true;
}

export type StorageEntry = { name: string; folder: boolean };

export class LastOwnerError extends Error {
  constructor() {
    super("last_owner");
    this.name = "LastOwnerError";
  }
}

export type AccountPurge = {
  isLastOwner(userId: string): Promise<boolean>;
  listStorage(prefix: string): Promise<StorageEntry[]>;
  removeStorage(paths: string[]): Promise<void>;
  listingIds(userId: string): Promise<string[]>;
  deletePurchaseRequests(userId: string, listingIds: string[]): Promise<void>;
  anonymizeReports(email: string): Promise<void>;
  deleteListings(userId: string): Promise<void>;
  deleteAuthUser(userId: string): Promise<void>;
};

export async function collectStoragePaths(list: (prefix: string) => Promise<StorageEntry[]>, userId: string) {
  const paths: string[] = [];
  async function walk(prefix: string, depth: number) {
    if (depth > 4) return;
    const rows = await list(prefix);
    for (const row of rows) {
      const name = row.name.replace(/^\/+|\/+$/g, "");
      if (!name || name.includes("..")) continue;
      const next = `${prefix}${name}`;
      if (row.folder) await walk(`${next}/`, depth + 1);
      else paths.push(next);
    }
  }
  await walk(`${userId}/`, 0);
  return paths;
}

export async function purgeAccount(user: { id: string; email: string }, purge: AccountPurge) {
  if (await purge.isLastOwner(user.id)) throw new LastOwnerError();
  const paths = await collectStoragePaths((prefix) => purge.listStorage(prefix), user.id);
  if (paths.length > 0) await purge.removeStorage(paths);
  const listings = await purge.listingIds(user.id);
  await purge.deletePurchaseRequests(user.id, listings);
  if (user.email) await purge.anonymizeReports(user.email);
  await purge.deleteListings(user.id);
  await purge.deleteAuthUser(user.id);
}

export function createAccountPurge(config: ServiceConfig): AccountPurge {
  const fetchImpl = config.fetchImpl ?? fetch;
  return {
    async isLastOwner(userId) {
      const url = new URL(`${root(config)}/rest/v1/user_roles`);
      url.searchParams.set("select", "user_id");
      url.searchParams.set("role", "eq.owner");
      const response = await fetchImpl(url, { headers: serviceHeaders(config) });
      if (!response.ok) throw new Error("db_failed");
      const rows = (await response.json()) as { user_id?: unknown }[];
      if (!Array.isArray(rows)) throw new Error("db_failed");
      const owners = rows
        .map((row) => row.user_id)
        .filter((id): id is string => typeof id === "string");
      return owners.includes(userId) && owners.filter((id) => id !== userId).length === 0;
    },
    async listStorage(prefix) {
      const collected: StorageEntry[] = [];
      const pageSize = 1000;
      for (let offset = 0; offset < pageSize * 50; offset += pageSize) {
        const response = await fetchImpl(`${root(config)}/storage/v1/object/list/listing-images`, {
          method: "POST",
          headers: serviceHeaders(config),
          body: JSON.stringify({ prefix, limit: pageSize, offset }),
        });
        if (!response.ok) throw new Error("storage_failed");
        const rows = (await response.json()) as { name?: unknown; id?: unknown }[];
        if (!Array.isArray(rows)) throw new Error("storage_failed");
        const page = rows
          .filter((row): row is { name: string; id?: unknown } => typeof row.name === "string" && row.name.length > 0)
          .map((row) => ({ name: row.name, folder: row.id == null }));
        collected.push(...page);
        if (page.length < pageSize) break;
      }
      return collected;
    },
    async removeStorage(paths) {
      // DELETE /object/{bucket} requires {"prefixes":[...]}, at least one and at most 1000 per request.
      const prefixes = uniqueStoragePaths(paths);
      if (prefixes.length === 0) return;
      const batchSize = 1000;
      for (let offset = 0; offset < prefixes.length; offset += batchSize) {
        const batch = prefixes.slice(offset, offset + batchSize);
        const response = await fetchImpl(`${root(config)}/storage/v1/object/listing-images`, {
          method: "DELETE",
          headers: serviceHeaders(config),
          body: JSON.stringify({ prefixes: batch }),
        });
        if (!response.ok) throw new Error("storage_failed");
        const deleted = await storageJson(response);
        if (!Array.isArray(deleted)) throw new Error("storage_failed");
      }
    },
    async listingIds(userId) {
      const url = new URL(`${root(config)}/rest/v1/listings`);
      url.searchParams.set("select", "id");
      url.searchParams.set("seller_id", `eq.${userId}`);
      const response = await fetchImpl(url, { headers: serviceHeaders(config) });
      if (!response.ok) throw new Error("db_failed");
      const rows = (await response.json()) as { id?: unknown }[];
      if (!Array.isArray(rows)) throw new Error("db_failed");
      return rows.filter((row): row is { id: string } => typeof row.id === "string").map((row) => row.id);
    },
    async deletePurchaseRequests(userId, listingIds) {
      await restDelete(config, fetchImpl, "purchase_requests", `buyer_id=eq.${userId}`);
      if (listingIds.length === 0) return;
      const list = listingIds.map((id) => `"${id}"`).join(",");
      await restDelete(config, fetchImpl, "purchase_requests", `listing_id=in.(${list})`);
    },
    async anonymizeReports(email) {
      const url = new URL(`${root(config)}/rest/v1/content_reports`);
      url.searchParams.set("reporter_email", `eq.${email}`);
      const response = await fetchImpl(url, {
        method: "PATCH",
        headers: { ...serviceHeaders(config), prefer: "return=minimal" },
        body: JSON.stringify({ reporter_name: ANONYMOUS_NAME, reporter_email: ANONYMOUS_EMAIL }),
      });
      if (!response.ok && response.status !== 404) throw new Error("db_failed");
    },
    async deleteListings(userId) {
      await restDelete(config, fetchImpl, "listings", `seller_id=eq.${userId}`);
    },
    async deleteAuthUser(userId) {
      const response = await fetchImpl(`${root(config)}/auth/v1/admin/users/${userId}`, {
        method: "DELETE",
        headers: serviceHeaders(config),
      });
      if (!response.ok) throw new Error("auth_failed");
    },
  };
}

export type DeleteAccountDeps = {
  origins: ReadonlySet<string>;
  config: ServiceConfig | null;
  readUser(jwt: string): Promise<{ id: string; email: string } | null>;
  purge?: AccountPurge;
};

export async function handleDeleteAccount(request: Request, deps: DeleteAccountDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") return empty(204, origin);
  if (request.method !== "POST") return json(405, "method", origin);
  if (!deps.config) return json(503, "unavailable", origin);

  const header = request.headers.get("authorization") ?? "";
  const jwt = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!jwt) return json(401, "unauthorized", origin);

  const body = await readLimitedBody(request);
  if (!body.ok) return json(400, "confirm", origin);
  let parsed: DeleteConfirmation | null = null;
  try {
    const text = new TextDecoder().decode(body.bytes);
    parsed = text.trim() ? (JSON.parse(text) as DeleteConfirmation) : null;
  } catch {
    return json(400, "confirm", origin);
  }
  if (!deleteConfirmationAccepted(parsed)) return json(400, "confirm", origin);

  try {
    const user = await deps.readUser(jwt);
    if (!user?.id) return json(401, "unauthorized", origin);
    await purgeAccount(
      { id: user.id, email: user.email },
      deps.purge ?? createAccountPurge(deps.config),
    );
  } catch (error) {
    if (error instanceof LastOwnerError) {
      return json(409, "last_owner", origin, {
        error: "last_owner",
        message: "The last owner cannot be deleted.",
      });
    }
    return json(500, "unavailable", origin);
  }
  return json(200, null, origin, { ok: true });
}

export function deleteAccountOrigins(extra: string | undefined) {
  return allowedOriginSet(extra);
}

async function storageJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("storage_failed");
  }
}

function uniqueStoragePaths(paths: string[]) {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const path of paths) {
    const trimmed = path.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
  }
  return unique;
}

function root(config: ServiceConfig) {
  return config.url.replace(/\/$/, "");
}

function serviceHeaders(config: ServiceConfig): Record<string, string> {
  return {
    accept: "application/json",
    apikey: config.serviceRoleKey,
    authorization: `Bearer ${config.serviceRoleKey}`,
    "content-type": "application/json",
  };
}

async function restDelete(
  config: ServiceConfig,
  fetchImpl: typeof fetch,
  table: string,
  filter: string,
) {
  const response = await fetchImpl(`${root(config)}/rest/v1/${table}?${filter}`, {
    method: "DELETE",
    headers: { ...serviceHeaders(config), prefer: "return=minimal" },
  });
  if (!response.ok) throw new Error("db_failed");
}

function empty(status: number, origin: string | null) {
  return withCors(new Response(null, { status, headers: { "cache-control": "no-store" } }), origin);
}

function json(
  status: number,
  code: string | null,
  origin: string | null,
  body?: { ok: true } | { error: string; message: string },
) {
  const payload = body ?? { error: code };
  return withCors(
    new Response(JSON.stringify(payload), {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    }),
    origin,
  );
}

function withCors(response: Response, origin: string | null) {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-methods", "POST, OPTIONS");
  headers.set("access-control-allow-headers", "authorization, content-type, apikey");
  headers.set("access-control-max-age", "86400");
  headers.set("vary", "Origin");
  if (origin) headers.set("access-control-allow-origin", origin);
  return new Response(response.body, { status: response.status, headers });
}
