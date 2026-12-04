import { isBotUserAgent } from "./bot";
import type { AnalyticsRecord } from "./constants";
import { utcDay } from "./day";
import { deviceType } from "./device";
import { visitorHash } from "./hash";
import { empty, jsonError, readLimitedBody } from "./http";
import { clientIp, userAgent } from "./ip";
import { allowedRequestOrigin } from "./origin";
import { referrerHost } from "./referrer";
import { parseTrackBody } from "./schema";
import { withoutEmail } from "./text";

export type TrackDeps = {
  now: () => Date;
  origins: ReadonlySet<string>;
  saltForDay: (day: string) => Promise<string>;
  lookupCountry: (ip: string | null, timeZone: string | null) => Promise<string | null> | string | null;
  record: (event: AnalyticsRecord) => Promise<boolean>;
};

export async function handleTrack(request: Request, deps: TrackDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") {
    if (!origin) return jsonError(403, "forbidden", null);
    return empty(204, origin);
  }
  if (request.method !== "POST") return jsonError(405, "method", origin);
  if (!origin) return jsonError(403, "forbidden", null);

  const ua = userAgent(request.headers);
  if (isBotUserAgent(ua)) {
    await request.body?.cancel().catch(() => undefined);
    return empty(204, origin);
  }

  const body = await readLimitedBody(request);
  if (!body.ok) return jsonError(413, "too_large", origin);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body.bytes));
  } catch {
    return jsonError(400, "invalid", origin);
  }
  const parsed = parseTrackBody(parsedJson);
  if (!parsed.ok) return jsonError(400, "invalid", origin);

  try {
    const day = utcDay(deps.now());
    const ip = clientIp(request.headers);
    const salt = await deps.saltForDay(day);
    const hash = await visitorHash(salt, ip ?? "", ua);
    const country = normalizeCountry(await deps.lookupCountry(ip, parsed.value.tz));
    const record: AnalyticsRecord = {
      p_visitor_hash: hash,
      p_event: parsed.value.event,
      p_path: parsed.value.path,
      p_referrer_host: referrerHost(parsed.value.referrer),
      p_utm_source: withoutEmail(parsed.value.utm_source),
      p_utm_medium: withoutEmail(parsed.value.utm_medium),
      p_utm_campaign: withoutEmail(parsed.value.utm_campaign),
      p_country: country,
      p_device: deviceType(ua, parsed.value.viewport_width),
      p_locale: parsed.value.locale,
      p_search_term: withoutEmail(parsed.value.search_term),
      p_result_count: parsed.value.result_count,
    };
    await deps.record(record);
    return empty(204, origin);
  } catch {
    return jsonError(503, "unavailable", origin);
  }
}

function normalizeCountry(value: string | null): string | null {
  if (!value) return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}
