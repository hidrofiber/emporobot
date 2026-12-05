export const SIGNUP_CONSENT_KEY = "emporobot-signup-consent";

export type SignupConsent = {
  age: true;
  terms: true;
  sellerType: "privat" | "haendler";
  company: string;
  vat: string;
  locale: "de" | "en";
  displayName: string;
};

export function parseSignupConsent(raw: string | null): SignupConsent | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.age !== true || record.terms !== true) return null;
  if (record.sellerType !== "privat" && record.sellerType !== "haendler") return null;
  if (record.locale !== "de" && record.locale !== "en") return null;
  if (typeof record.company !== "string" || typeof record.vat !== "string" || typeof record.displayName !== "string") {
    return null;
  }
  if (record.company.length > 120 || record.vat.length > 32 || record.displayName.length > 80) return null;
  return {
    age: true,
    terms: true,
    sellerType: record.sellerType,
    company: record.company,
    vat: record.vat,
    locale: record.locale,
    displayName: record.displayName,
  };
}

export function readSignupConsent(storage: Pick<Storage, "getItem">) {
  return parseSignupConsent(storage.getItem(SIGNUP_CONSENT_KEY));
}

export function writeSignupConsent(storage: Pick<Storage, "setItem">, consent: SignupConsent) {
  storage.setItem(SIGNUP_CONSENT_KEY, JSON.stringify(consent));
}

export function clearSignupConsent(storage: Pick<Storage, "removeItem">) {
  storage.removeItem(SIGNUP_CONSENT_KEY);
}
