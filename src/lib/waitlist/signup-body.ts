import { CONSENT_VERSION, consentTextSha256, type ConsentLocale } from "./consent";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignupCommand = {
  email: string;
  locale: ConsentLocale;
  consentVersion: string;
  consentTextSha256: string;
  source: string;
};

export type SignupDecision =
  | { kind: "spam" }
  | { kind: "invalid" }
  | { kind: "ok"; command: SignupCommand };

export async function parseSignupBody(value: unknown): Promise<SignupDecision> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { kind: "invalid" };
  const body = value as Record<string, unknown>;
  if (isHoneypot(body.company_url)) return { kind: "spam" };

  const email = normalizeEmail(body.email);
  const locale = body.locale === "de" || body.locale === "en" ? body.locale : null;
  if (!email || !locale) return { kind: "invalid" };
  if (body.consent_accepted !== true) return { kind: "invalid" };
  if (body.consent_version !== CONSENT_VERSION) return { kind: "invalid" };

  const expected = await consentTextSha256(locale);
  const given = typeof body.consent_text_sha256 === "string" ? body.consent_text_sha256.trim().toLowerCase() : "";
  if (given !== expected) return { kind: "invalid" };

  return {
    kind: "ok",
    command: {
      email,
      locale,
      consentVersion: CONSENT_VERSION,
      consentTextSha256: expected,
      source: normalizeSource(body.source),
    },
  };
}

function isHoneypot(value: unknown) {
  if (typeof value === "string") return value.trim() !== "";
  return value != null && value !== false;
}

function normalizeEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254 || !EMAIL.test(email)) return null;
  return email;
}

function normalizeSource(value: unknown) {
  if (typeof value === "string" && /^[a-z0-9_-]{1,32}$/.test(value)) return value;
  return "web";
}
