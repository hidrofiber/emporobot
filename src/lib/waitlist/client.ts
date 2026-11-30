import { getBasePath } from "@/lib/site";

export type PublicEnv = Record<string, string | undefined>;

/**
 * Ohne Override liest der Client die Werte als literale `process.env.NEXT_PUBLIC_*`.
 * Next ersetzt nur diese Schreibweise im Bundle. Ein gesammeltes process.env-Objekt bleibt im Browser leer.
 */
export function isWaitlistDoiEnabled(env?: PublicEnv): boolean {
  const flag = env ? env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED : process.env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED;
  const url = env ? env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL;
  return flag === "1" && Boolean(url?.trim());
}

/** Startseite mit basePath. Pages: `/emporobot/de/`, IONOS: `/de/`. */
export function localeHome(locale: string, basePath = getBasePath()): string {
  return `${basePath}/${locale}/`;
}

export type SignupPayload = {
  email: string;
  locale: "de" | "en";
  consent_accepted: true;
  consent_version: string;
  consent_text_sha256: string;
  company_url: string;
  source: "web";
};

export type WaitlistTokenKind = "confirm" | "unsubscribe";

type CallOptions = {
  env?: PublicEnv;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
};

export async function postWaitlistSignup(
  payload: SignupPayload,
  options: CallOptions = {},
): Promise<"ok" | "unavailable"> {
  if (!isWaitlistDoiEnabled(options.env)) return "unavailable";
  const supabaseUrl = options.env ? options.env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL;
  return call(functionUrl(supabaseUrl ?? "", "waitlist-signup"), payload, options);
}

export async function postWaitlistToken(
  kind: WaitlistTokenKind,
  token: string,
  options: CallOptions = {},
): Promise<"ok" | "failed" | "unconfigured"> {
  const supabaseUrl = options.env ? options.env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl?.trim()) return "unconfigured";
  const name = kind === "confirm" ? "waitlist-confirm" : "waitlist-unsubscribe";
  const outcome = await call(functionUrl(supabaseUrl, name), { token }, options);
  return outcome === "ok" ? "ok" : "failed";
}

async function call(url: string, payload: unknown, options: CallOptions): Promise<"ok" | "unavailable"> {
  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      method: "POST",
      body: JSON.stringify(payload),
      signal: options.signal,
      cache: "no-store",
      credentials: "omit",
      mode: "cors",
      headers: requestHeaders(options.env),
    });
    if (!response.ok) return "unavailable";
    const body = (await response.json()) as { ok?: unknown };
    return body.ok === true ? "ok" : "unavailable";
  } catch {
    return "unavailable";
  }
}

function functionUrl(supabaseUrl: string, name: string) {
  return `${supabaseUrl.replace(/\/$/, "")}/functions/v1/${name}`;
}

function requestHeaders(env: PublicEnv | undefined): HeadersInit {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const anon = (env ? env.NEXT_PUBLIC_SUPABASE_ANON_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim() ?? "";
  if (anon) {
    headers.apikey = anon;
    headers.authorization = `Bearer ${anon}`;
  }
  return headers;
}
