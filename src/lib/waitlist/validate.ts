import { isLocale, type Locale } from "@/i18n/routing";

export const WAITLIST_ROLES = ["kaeufer", "verkaeufer", "beides"] as const;

export type WaitlistRole = (typeof WAITLIST_ROLES)[number];

export type WaitlistInput = {
  email: string;
  role: WaitlistRole | null;
  locale: Locale;
  consent: true;
};

export type FieldName = "email" | "role" | "consent" | "form";

export type FieldErrorCode =
  | "invalid_email"
  | "invalid_role"
  | "consent_required"
  | "invalid_body"
  | "forbidden"
  | "unavailable"
  | "rate_limited";

export type FieldErrors = Partial<Record<FieldName, FieldErrorCode>>;

export type ValidationResult =
  | { ok: true; spam: true }
  | { ok: true; spam: false; value: WaitlistInput }
  | { ok: false; errors: FieldErrors };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isEmail(value: string) {
  return value.length >= 3 && value.length <= 254 && EMAIL.test(value);
}

function isConsent(value: unknown) {
  return value === true || value === "true" || value === "on" || value === "1";
}

function isRole(value: string): value is WaitlistRole {
  return (WAITLIST_ROLES as readonly string[]).includes(value);
}

export function validateWaitlist(raw: unknown): ValidationResult {
  if (!raw || typeof raw !== "object") {
    return { ok: false, errors: { form: "invalid_body" } };
  }

  const body = raw as Record<string, unknown>;
  const honeypot = body.company_url;
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return { ok: true, spam: true };
  }

  const errors: FieldErrors = {};
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!isEmail(email)) {
    errors.email = "invalid_email";
  }

  let role: WaitlistRole | null = null;
  if (typeof body.role === "string" && isRole(body.role)) {
    role = body.role;
  } else {
    errors.role = "invalid_role";
  }

  if (!isConsent(body.consent)) {
    errors.consent = "consent_required";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const requestedLocale = typeof body.locale === "string" ? body.locale : undefined;
  const locale = isLocale(requestedLocale) ? requestedLocale : "de";

  return {
    ok: true,
    spam: false,
    value: {
      email: email.toLowerCase(),
      role,
      locale,
      consent: true,
    },
  };
}
