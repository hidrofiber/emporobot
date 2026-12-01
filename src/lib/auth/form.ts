export const PASSWORD_MIN_LENGTH = 10;

/**
 * Leeres `identities` ist die nicht aufzählende Antwort für eine schon bekannte Adresse.
 * Dieselbe Postfach-Ansicht, kein Hinweis ob das Konto existiert.
 */
export function registrationOutcome(
  error: { message: string } | null,
  identities: readonly unknown[] | null | undefined,
): "inbox" | "failed" {
  if (identities && identities.length === 0 && !error) return "inbox";
  if (error && !/already registered|already exists/i.test(error.message)) return "failed";
  return "inbox";
}

export function emailProblem(value: string): "missing" | "invalid" | null {
  const email = value.trim();
  if (!email) return "missing";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "invalid";
  return null;
}

/** Mindestlänge ohne Zeichenklassen. Die Wiederholung muss exakt stimmen. */
export function newPasswordProblem(password: string, confirm: string): "short" | "mismatch" | null {
  if (password.length < PASSWORD_MIN_LENGTH) return "short";
  if (password !== confirm) return "mismatch";
  return null;
}
