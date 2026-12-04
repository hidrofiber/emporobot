import { getBasePath } from "@/lib/site";
import { isAdminPath, publicPath } from "./admin-path";
import type { AnalyticsEventName, ErrorLevel } from "./constants";
import { maskEmails, shortHash, truncateChars } from "./text";

const ERROR_LIMIT = 8;

let reportedErrors = 0;
const reportedFingerprints = new Set<string>();

export function resetAnalyticsState(): void {
  reportedErrors = 0;
  reportedFingerprints.clear();
}

type PublicEnv = Record<string, string | undefined>;

/**
 * Ohne Override liest der Client die Werte als literale `process.env.NEXT_PUBLIC_*`.
 * Next ersetzt nur diese Schreibweise im Bundle. Ein gesammeltes process.env-Objekt bleibt im Browser leer.
 */
export function isAnalyticsEnabled(env?: PublicEnv): boolean {
  const flag = env ? env.NEXT_PUBLIC_ANALYTICS_ENABLED : process.env.NEXT_PUBLIC_ANALYTICS_ENABLED;
  const url = env ? env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL;
  return flag === "1" && Boolean(url?.trim());
}

export function functionUrl(supabaseUrl: string, name: "track" | "log-error"): string {
  return `${supabaseUrl.replace(/\/$/, "")}/functions/v1/${name}`;
}

export type TrackFields = {
  path?: string;
  referrer?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  locale?: string;
  viewport_width?: number;
  search_term?: string;
  result_count?: number;
  tz?: string;
};

function view(): Window | null {
  const host = globalThis as typeof globalThis & { window?: Window };
  return host.window ?? null;
}

/** Für Suche, Warteliste und Inserat. Ohne Flag ein No-op, auch auf /admin. */
export function trackEvent(event: AnalyticsEventName, fields: TrackFields = {}): void {
  if (!isAnalyticsEnabled()) return;
  const win = view();
  if (!win) return;
  const basePath = getBasePath();
  if (isAdminPath(win.location.pathname, basePath)) return;
  const payload = pagePayload(win, event, basePath, fields);
  if (!payload) return;
  deliver(win, functionUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", "track"), payload);
}

/** Eine Seitenansicht und der gedrosselte Fehler-Melder. Gibt die Aufräumfunktion zurück. */
export function bindPageAnalytics(supabaseUrl: string): () => void {
  if (!isAnalyticsEnabled()) return () => undefined;
  const win = view();
  if (!win) return () => undefined;
  const basePath = getBasePath();
  if (isAdminPath(win.location.pathname, basePath)) return () => undefined;
  trackEvent("pageview");
  return installErrorReporter(win, supabaseUrl, basePath);
}

function pagePayload(
  win: Window,
  event: AnalyticsEventName,
  basePath: string,
  fields: TrackFields,
): Record<string, string | number> | null {
  const path = fields.path ?? publicPath(win.location.pathname, basePath);
  if (!path.startsWith("/") || path.length > 300 || isAdminPath(path, basePath)) return null;
  const params = new URLSearchParams(win.location.search);
  const payload: Record<string, string | number> = { event, path };
  const referrer = fields.referrer ?? win.document.referrer;
  if (referrer && referrer.length <= 500) payload.referrer = referrer;
  assignUtm(payload, "utm_source", fields.utm_source ?? params.get("utm_source"));
  assignUtm(payload, "utm_medium", fields.utm_medium ?? params.get("utm_medium"));
  assignUtm(payload, "utm_campaign", fields.utm_campaign ?? params.get("utm_campaign"));
  const locale = fields.locale ?? win.document.documentElement.lang;
  if (locale && /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}$/.test(locale)) payload.locale = locale;
  const width = fields.viewport_width ?? Math.round(win.innerWidth);
  if (Number.isInteger(width) && width >= 0 && width <= 8192) payload.viewport_width = width;
  const tz = fields.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz && tz.length <= 64 && /^[A-Za-z0-9_+-]{1,32}(?:\/[A-Za-z0-9_+-]{1,32}){0,2}$/.test(tz)) payload.tz = tz;
  const search = fields.search_term?.trim();
  if ((event === "search" || event === "zero_result_search") && search && search.length <= 80 && !search.includes("@")) {
    payload.search_term = search;
  }
  const results = fields.result_count;
  if (
    (event === "search" || event === "zero_result_search") &&
    typeof results === "number" &&
    Number.isInteger(results) &&
    results >= 0 &&
    results <= 1_000_000
  ) {
    payload.result_count = results;
  }
  return payload;
}

function assignUtm(payload: Record<string, string | number>, key: string, value: string | null) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || trimmed.length > 80 || trimmed.includes("@")) return;
  payload[key] = trimmed;
}

function installErrorReporter(win: Window, supabaseUrl: string, basePath: string): () => void {
  const previousError = win.onerror;
  const previousRejection = win.onunhandledrejection;
  win.onerror = (message, source, line, column, error) => {
    const text = error instanceof Error ? error.message : typeof message === "string" ? message : "Error";
    const code = error instanceof Error ? error.name : "Error";
    reportError(win, supabaseUrl, basePath, "error", code, text);
    if (typeof previousError === "function") return previousError.call(win, message, source, line, column, error);
    return false;
  };
  win.onunhandledrejection = (event) => {
    const reason = event.reason;
    const text = reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "unhandledrejection";
    const code = reason instanceof Error ? reason.name : "unhandledrejection";
    reportError(win, supabaseUrl, basePath, "error", code, text);
    if (typeof previousRejection === "function") previousRejection.call(win, event);
  };
  return () => {
    win.onerror = previousError;
    win.onunhandledrejection = previousRejection;
  };
}

function reportError(win: Window, supabaseUrl: string, basePath: string, level: ErrorLevel, code: string, message: string) {
  if (!isAnalyticsEnabled() || isAdminPath(win.location.pathname, basePath)) return;
  if (message.includes("/functions/v1/log-error")) return;
  if (reportedErrors >= ERROR_LIMIT) return;
  const path = publicPath(win.location.pathname, basePath);
  const text = truncateChars(maskEmails(message.trim() || "Error"), 500);
  const safeCode = /^[A-Za-z0-9_.:-]{1,80}$/.test(code) && !code.includes("@") ? code : "Error";
  const fingerprint = shortHash(`${level}|${safeCode}|${text}|${path}`);
  if (reportedFingerprints.has(fingerprint)) return;
  reportedFingerprints.add(fingerprint);
  reportedErrors += 1;
  const payload: Record<string, string> = {
    source: "web",
    level,
    code: safeCode,
    message: text,
    path,
    fingerprint,
  };
  const release = process.env.NEXT_PUBLIC_RELEASE?.trim();
  if (release && /^[A-Za-z0-9._+-]{1,64}$/.test(release)) payload.release = release;
  deliver(win, functionUrl(supabaseUrl, "log-error"), payload);
}

export function deliver(win: Window, url: string, payload: Record<string, string | number>): void {
  const body = JSON.stringify(payload);
  if (new TextEncoder().encode(body).byteLength > 2048) return;
  try {
    const beacon = win.navigator.sendBeacon;
    if (typeof beacon === "function") {
      const blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
      if (beacon.call(win.navigator, url, blob)) return;
    }
  } catch {
    // fetch unten
  }
  void win.fetch(url, {
    method: "POST",
    body,
    keepalive: true,
    mode: "cors",
    credentials: "omit",
    cache: "no-store",
    headers: { "content-type": "text/plain;charset=UTF-8" },
  }).catch(() => undefined);
}
