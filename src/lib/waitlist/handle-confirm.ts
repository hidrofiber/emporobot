import { allowedRequestOrigin } from "../analytics/origin";
import type { WaitlistDoiStore } from "./doi-store";
import { empty, json, readJson } from "./http";
import { TOKEN_BODY_LIMIT } from "./constants";
import { tokenHash } from "./tokens";

export type ConfirmDeps = {
  now: () => Date;
  origins: ReadonlySet<string>;
  doiEnabled: boolean;
  store: WaitlistDoiStore;
};

export async function handleConfirm(request: Request, deps: ConfirmDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") {
    if (!origin) return json(403, { error: "forbidden" }, null);
    return empty(204, origin);
  }
  if (request.method !== "POST") return json(405, { error: "method" }, origin);
  if (!origin) return json(403, { error: "forbidden" }, null);
  if (!deps.doiEnabled) {
    await request.body?.cancel().catch(() => undefined);
    return json(503, { error: "unavailable" }, origin);
  }

  const body = await readJson(request, TOKEN_BODY_LIMIT);
  if (!body.ok) return json(body.status, { error: body.status === 413 ? "too_large" : "invalid" }, origin);
  const token = readToken(body.value);
  if (!token) return json(200, { ok: false }, origin);

  try {
    const hash = await tokenHash(token);
    const confirmed = await deps.store.confirmByHash(hash, deps.now().toISOString());
    return json(200, { ok: confirmed }, origin);
  } catch {
    return json(503, { error: "unavailable" }, origin);
  }
}

function readToken(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const token = (value as Record<string, unknown>).token;
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  if (!/^[A-Za-z0-9_-]{43}$/.test(trimmed)) return null;
  return trimmed;
}
