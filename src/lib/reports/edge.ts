import type { ServiceConfig } from "@/lib/analytics/service-role";
import { readLimitedBody } from "@/lib/analytics/http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string) {
  return UUID.test(value);
}

export async function readJson(
  request: Request,
  maxBytes?: number,
): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false }> {
  const body = await readLimitedBody(request, maxBytes);
  if (!body.ok) return { ok: false };
  try {
    const text = new TextDecoder().decode(body.bytes).trim();
    if (!text) return { ok: false };
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { ok: false };
    return { ok: true, body: parsed as Record<string, unknown> };
  } catch {
    return { ok: false };
  }
}

export function serviceHeaders(config: ServiceConfig): Record<string, string> {
  return {
    accept: "application/json",
    apikey: config.serviceRoleKey,
    authorization: `Bearer ${config.serviceRoleKey}`,
  };
}

export function root(config: ServiceConfig) {
  return config.url.replace(/\/$/, "");
}

export async function readCaller(config: ServiceConfig, fetchImpl: typeof fetch, jwt: string) {
  const response = await fetchImpl(`${root(config)}/auth/v1/user`, {
    headers: { authorization: `Bearer ${jwt}`, apikey: config.serviceRoleKey },
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { id?: unknown };
  return typeof body.id === "string" && isUuid(body.id) ? body.id : null;
}

export function bearer(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
}

export function json(status: number, body: unknown, origin: string | null) {
  return withCors(
    new Response(JSON.stringify(body), {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    }),
    origin,
  );
}

export function empty(status: number, origin: string | null) {
  return withCors(new Response(null, { status, headers: { "cache-control": "no-store" } }), origin);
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

export async function rpc(config: ServiceConfig, fetchImpl: typeof fetch, name: string, args: Record<string, unknown>) {
  const response = await fetchImpl(`${root(config)}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...serviceHeaders(config), "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  const text = (await response.text()).trim();
  return { ok: response.ok, status: response.status, text };
}

export function rpcText(text: string) {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    return typeof parsed === "string" ? parsed : null;
  } catch {
    return null;
  }
}
