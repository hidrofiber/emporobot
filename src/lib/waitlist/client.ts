import { getBasePath } from "@/lib/site";

export type PublicEnv = Record<string, string | undefined>;

export function isWaitlistDoiEnabled(env: PublicEnv = process.env): boolean {
  return env.NEXT_PUBLIC_WAITLIST_DOI_ENABLED === "1" && Boolean(env.NEXT_PUBLIC_SUPABASE_URL?.trim());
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
  const env = options.env ?? process.env;
  if (!isWaitlistDoiEnabled(env)) return "unavailable";
  return call(functionUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? "", "waitlist-signup"), payload, env, options);
}

export async function postWaitlistToken(
  kind: WaitlistTokenKind,
  token: string,
  options: CallOptions = {},
): Promise<"ok" | "failed" | "unconfigured"> {
  const env = options.env ?? process.env;
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  if (!supabaseUrl) return "unconfigured";
  const name = kind === "confirm" ? "waitlist-confirm" : "waitlist-unsubscribe";
  const outcome = await call(functionUrl(supabaseUrl, name), { token }, env, options);
  return outcome === "ok" ? "ok" : "failed";
}

async function call(
  url: string,
  payload: unknown,
  env: PublicEnv,
  options: CallOptions,
): Promise<"ok" | "unavailable"> {
  try {
    const response = await (options.fetchImpl ?? fetch)(url, {
      method: "POST",
      body: JSON.stringify(payload),
      signal: options.signal,
      cache: "no-store",
      credentials: "omit",
      mode: "cors",
      headers: requestHeaders(env),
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

function requestHeaders(env: PublicEnv): HeadersInit {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (anon) {
    headers.apikey = anon;
    headers.authorization = `Bearer ${anon}`;
  }
  return headers;
}
