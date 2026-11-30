import { DEFAULT_ORIGINS } from "./constants";

export function allowedOriginSet(extra: string | undefined): Set<string> {
  const origins = new Set<string>(DEFAULT_ORIGINS);
  if (!extra) return origins;
  for (const part of extra.split(",")) {
    const origin = part.trim();
    if (!origin || origin === "*" || origin.endsWith("/")) continue;
    origins.add(origin);
  }
  return origins;
}

export function allowedRequestOrigin(headers: Headers, allowed: ReadonlySet<string>): string | null {
  const origin = headers.get("origin")?.trim() ?? "";
  if (!origin || !allowed.has(origin)) return null;
  return origin;
}
