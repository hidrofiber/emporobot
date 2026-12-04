import { ANALYTICS_EVENTS, type AnalyticsEventName, type ErrorLevel, ERROR_LEVELS } from "./constants";
import { maskEmails, shortHash, truncateChars } from "./text";

const EVENTS = new Set<string>(ANALYTICS_EVENTS);
const LEVELS = new Set<string>(ERROR_LEVELS);

const TRACK_KEYS = new Set([
  "event",
  "path",
  "referrer",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "locale",
  "viewport_width",
  "search_term",
  "tz",
  "result_count",
]);

const ERROR_KEYS = new Set(["source", "level", "code", "message", "path", "release", "fingerprint"]);

const LOCALE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}$/;
const TIME_ZONE = /^[A-Za-z0-9_+-]{1,32}(?:\/[A-Za-z0-9_+-]{1,32}){0,2}$/;
const CODE = /^[A-Za-z0-9_.:-]{1,80}$/;
const RELEASE = /^[A-Za-z0-9._+-]{1,64}$/;
const FINGERPRINT = /^[A-Za-z0-9_-]{8,120}$/;

export type TrackBody = {
  event: AnalyticsEventName;
  path: string;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  locale: string | null;
  viewport_width: number | null;
  search_term: string | null;
  tz: string | null;
  result_count: number | null;
};

export type ErrorBody = {
  source: "web";
  level: ErrorLevel;
  code: string | null;
  message: string;
  path: string | null;
  release: string | null;
  fingerprint: string;
};

export function parseTrackBody(value: unknown): { ok: true; value: TrackBody } | { ok: false } {
  if (!isRecord(value) || !exactKeys(value, TRACK_KEYS)) return { ok: false };
  if (typeof value.event !== "string" || !EVENTS.has(value.event)) return { ok: false };
  const path = requiredPath(value.path);
  if (!path) return { ok: false };
  const referrer = optionalText(value.referrer, 500);
  const utmSource = optionalText(value.utm_source, 80);
  const utmMedium = optionalText(value.utm_medium, 80);
  const utmCampaign = optionalText(value.utm_campaign, 80);
  const locale = optionalText(value.locale, 35);
  const searchTerm = optionalText(value.search_term, 80);
  const tz = optionalText(value.tz, 64);
  if (
    referrer === false ||
    utmSource === false ||
    utmMedium === false ||
    utmCampaign === false ||
    searchTerm === false ||
    locale === false ||
    tz === false
  ) {
    return { ok: false };
  }
  if (locale && !LOCALE.test(locale)) return { ok: false };
  if (tz && !TIME_ZONE.test(tz)) return { ok: false };
  const viewport = viewportWidth(value.viewport_width);
  if (viewport === false) return { ok: false };
  const results = resultCount(value.result_count, value.event);
  if (results === false) return { ok: false };
  return {
    ok: true,
    value: {
      event: value.event as AnalyticsEventName,
      path,
      referrer,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
      locale,
      viewport_width: viewport,
      search_term: searchTerm,
      tz,
      result_count: results,
    },
  };
}

export function parseErrorBody(value: unknown): { ok: true; value: ErrorBody } | { ok: false } {
  if (!isRecord(value) || !exactKeys(value, ERROR_KEYS)) return { ok: false };
  if (value.source !== "web") return { ok: false };
  if (typeof value.level !== "string" || !LEVELS.has(value.level)) return { ok: false };
  if (typeof value.message !== "string") return { ok: false };
  const trimmed = value.message.trim();
  if (!trimmed) return { ok: false };
  const message = truncateChars(maskEmails(trimmed), 500);
  if (!message) return { ok: false };

  const code = optionalToken(value.code, 80, CODE);
  const release = optionalToken(value.release, 64, RELEASE);
  const path = optionalPath(value.path);
  if (code === false || release === false || path === false) return { ok: false };

  const fingerprint = cleanFingerprint(value.fingerprint, `${value.level}|${code ?? ""}|${message}|${path ?? ""}`);
  return {
    ok: true,
    value: {
      source: "web",
      level: value.level as ErrorLevel,
      code,
      message,
      path,
      release,
      fingerprint,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, allowed: ReadonlySet<string>): boolean {
  return Object.keys(value).every((key) => allowed.has(key));
}

function requiredPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (!path.startsWith("/") || path.length > 300 || hasControl(path) || path.includes("@")) return null;
  return path;
}

function optionalPath(value: unknown): string | null | false {
  if (value == null) return null;
  if (typeof value !== "string") return false;
  const masked = maskEmails(value.trim());
  if (!masked) return null;
  if (masked.length > 300 || !masked.startsWith("/") || hasControl(masked) || masked.includes("@")) return false;
  return masked;
}

function optionalText(value: unknown, max: number): string | null | false {
  if (value == null) return null;
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) return false;
  return trimmed;
}

function optionalToken(value: unknown, max: number, pattern: RegExp): string | null | false {
  if (value == null) return null;
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) return false;
  if (trimmed.includes("@")) return null;
  if (!pattern.test(trimmed)) return false;
  return trimmed;
}

function resultCount(value: unknown, event: string): number | null | false {
  if (value == null) return null;
  if (event !== "search" && event !== "zero_result_search") return false;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1_000_000) return false;
  return value;
}

function viewportWidth(value: unknown): number | null | false {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 8192) return false;
  return value;
}

function cleanFingerprint(value: unknown, fallbackSource: string): string {
  if (typeof value === "string" && FINGERPRINT.test(value.trim())) return value.trim();
  return shortHash(fallbackSource);
}

function hasControl(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}
