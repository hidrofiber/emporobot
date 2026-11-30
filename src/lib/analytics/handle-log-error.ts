import type { StoredError } from "./constants";
import { utcDay } from "./day";
import { visitorHash } from "./hash";
import { empty, jsonError, readLimitedBody } from "./http";
import { clientIp, userAgent } from "./ip";
import { allowedRequestOrigin } from "./origin";
import { parseErrorBody } from "./schema";

export type ErrorLogStore = {
  findToday(fingerprint: string, day: string): Promise<{ id: string; count: number } | null>;
  insert(row: StoredError, at: string): Promise<void>;
  bump(id: string, count: number, lastSeenAt: string): Promise<void>;
};

export type LogErrorDeps = {
  now: () => Date;
  origins: ReadonlySet<string>;
  saltForDay: (day: string) => Promise<string>;
  allow: (visitorHash: string, day: string) => boolean;
  store: ErrorLogStore;
};

export async function handleLogError(request: Request, deps: LogErrorDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") {
    if (!origin) return jsonError(403, "forbidden", null);
    return empty(204, origin);
  }
  if (request.method !== "POST") return jsonError(405, "method", origin);
  if (!origin) return jsonError(403, "forbidden", null);

  const body = await readLimitedBody(request);
  if (!body.ok) return jsonError(413, "too_large", origin);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body.bytes));
  } catch {
    return jsonError(400, "invalid", origin);
  }
  const parsed = parseErrorBody(parsedJson);
  if (!parsed.ok) return jsonError(400, "invalid", origin);

  try {
    const day = utcDay(deps.now());
    const ip = clientIp(request.headers);
    const salt = await deps.saltForDay(day);
    const hash = await visitorHash(salt, ip ?? "", userAgent(request.headers));
    if (!deps.allow(hash, day)) return empty(204, origin);

    const at = deps.now().toISOString();
    const row: StoredError = {
      source: "web",
      level: parsed.value.level,
      code: parsed.value.code,
      message: parsed.value.message,
      path: parsed.value.path,
      release: parsed.value.release,
      fingerprint: parsed.value.fingerprint,
    };
    const existing = await deps.store.findToday(row.fingerprint, day);
    if (existing) await deps.store.bump(existing.id, existing.count + 1, at);
    else await deps.store.insert(row, at);
    return empty(204, origin);
  } catch {
    return jsonError(503, "unavailable", origin);
  }
}
