export const PASSWORD_MIN_LENGTH = 10;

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
