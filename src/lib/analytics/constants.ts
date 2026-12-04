export const MAX_BODY_BYTES = 2048;

export const ANALYTICS_EVENTS = [
  "pageview",
  "search",
  "waitlist_view",
  "waitlist_submit",
  "waitlist_confirmed",
  "listing_view",
  "listing_create_start",
  "listing_published",
  "inquiry_submit",
  "zero_result_search",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export const DEVICES = ["mobile", "tablet", "desktop", "unknown"] as const;

export type DeviceType = (typeof DEVICES)[number];

export const ERROR_LEVELS = ["warn", "error", "fatal"] as const;

export type ErrorLevel = (typeof ERROR_LEVELS)[number];

export const ERROR_DAILY_CAP = 20;

export const DEFAULT_ORIGINS = [
  "https://emporobot.com",
  "https://www.emporobot.com",
  "https://hidrofiber.github.io",
] as const;

export const OWN_REFERRER_HOSTS = ["emporobot.com", "www.emporobot.com", "hidrofiber.github.io"] as const;

export type AnalyticsRecord = {
  p_visitor_hash: string;
  p_event: AnalyticsEventName;
  p_path: string;
  p_referrer_host: string | null;
  p_utm_source: string | null;
  p_utm_medium: string | null;
  p_utm_campaign: string | null;
  p_country: string | null;
  p_device: DeviceType;
  p_locale: string | null;
  p_search_term: string | null;
  p_result_count: number | null;
};

export type StoredError = {
  source: "web";
  level: ErrorLevel;
  code: string | null;
  message: string;
  path: string | null;
  release: string | null;
  fingerprint: string;
};
