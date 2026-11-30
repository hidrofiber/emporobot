import { readLimitedBody } from "../analytics/http";

export async function readJson(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 }> {
  const body = await readLimitedBody(request, maxBytes);
  if (!body.ok) return { ok: false, status: 413 };
  if (body.bytes.byteLength === 0) return { ok: false, status: 400 };
  try {
    return { ok: true, value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body.bytes)) };
  } catch {
    return { ok: false, status: 400 };
  }
}

export function json(status: number, payload: unknown, origin: string | null): Response {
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

export function empty(status: number, origin: string | null): Response {
  return withCors(new Response(null, { status, headers: { "cache-control": "no-store" } }), origin);
}

function withCors(response: Response, origin: string | null): Response {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("vary", "Origin");
  headers.set("access-control-allow-methods", "POST, OPTIONS");
  headers.set("access-control-allow-headers", "content-type, apikey, authorization");
  headers.set("access-control-max-age", "86400");
  return new Response(response.body, { status: response.status, headers });
}
