import { allowedRequestOrigin } from "../analytics/origin";
import { CONFIRM_TTL_MS, GLOBAL_MAILS_PER_HOUR, MAIL_COOLDOWN_MS, SIGNUP_BODY_LIMIT } from "./constants";
import type { WaitlistDoiStore } from "./doi-store";
import { empty, json, readJson } from "./http";
import { confirmationMail, type OutboundMail } from "./mail";
import { parseSignupBody } from "./signup-body";
import { createToken, tokenHash } from "./tokens";

export type SignupDeps = {
  now: () => Date;
  origins: ReadonlySet<string>;
  doiEnabled: boolean;
  mailReady: boolean;
  siteUrl: string;
  from: string;
  store: WaitlistDoiStore;
  send: (mail: OutboundMail) => Promise<void>;
  tokens?: () => { confirm: string; unsubscribe: string };
};

export async function handleSignup(request: Request, deps: SignupDeps): Promise<Response> {
  const origin = allowedRequestOrigin(request.headers, deps.origins);
  if (request.method === "OPTIONS") {
    if (!origin) return json(403, { error: "forbidden" }, null);
    return empty(204, origin);
  }
  if (request.method !== "POST") return json(405, { error: "method" }, origin);
  if (!origin) return json(403, { error: "forbidden" }, null);
  if (!deps.doiEnabled) {
    await cancel(request);
    return json(503, { error: "unavailable" }, origin);
  }

  const body = await readJson(request, SIGNUP_BODY_LIMIT);
  if (!body.ok) return json(body.status, { error: body.status === 413 ? "too_large" : "invalid" }, origin);

  const parsed = await parseSignupBody(body.value);
  if (parsed.kind === "spam") return json(200, { ok: true }, origin);
  if (parsed.kind === "invalid") return json(400, { error: "invalid" }, origin);
  if (!deps.mailReady) return json(503, { error: "unavailable" }, origin);

  try {
    const now = deps.now();
    const existing = await deps.store.findByEmail(parsed.command.email);
    if (existing && (existing.status === "confirmed" || existing.status === "unsubscribed")) {
      return neutral(origin);
    }
    if (existing?.confirmSentAt && now.getTime() - Date.parse(existing.confirmSentAt) < MAIL_COOLDOWN_MS) {
      return neutral(origin);
    }
    const sent = await deps.store.countSentSince(new Date(now.getTime() - 60 * 60 * 1000).toISOString());
    if (sent >= GLOBAL_MAILS_PER_HOUR) return json(503, { error: "unavailable" }, origin);

    const minted = deps.tokens?.() ?? { confirm: createToken(), unsubscribe: createToken() };
    const confirmTokenHash = await tokenHash(minted.confirm);
    const unsubscribeTokenHash = await tokenHash(minted.unsubscribe);
    const consentAt = now.toISOString();
    await deps.store.upsertPending({
      email: parsed.command.email,
      locale: parsed.command.locale,
      consentVersion: parsed.command.consentVersion,
      consentTextSha256: parsed.command.consentTextSha256,
      consentAt,
      confirmTokenHash,
      confirmTokenExpiresAt: new Date(now.getTime() + CONFIRM_TTL_MS).toISOString(),
      confirmSentAt: consentAt,
      unsubscribeTokenHash,
      source: parsed.command.source,
    });

    try {
      await deps.send(
        confirmationMail({
          from: deps.from,
          to: parsed.command.email,
          locale: parsed.command.locale,
          siteUrl: deps.siteUrl,
          confirmToken: minted.confirm,
          unsubscribeToken: minted.unsubscribe,
        }),
      );
    } catch {
      await deps.store.clearPendingTokens(parsed.command.email);
      return json(503, { error: "unavailable" }, origin);
    }
    return neutral(origin);
  } catch {
    return json(503, { error: "unavailable" }, origin);
  }
}

function neutral(origin: string) {
  return json(200, { ok: true }, origin);
}

async function cancel(request: Request) {
  await request.body?.cancel().catch(() => undefined);
}
