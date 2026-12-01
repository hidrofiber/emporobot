/** Zwei Buchstaben aus dem Namen, sonst aus dem lokalen Teil der E-Mail. */
export function accountInitials(name: string | null, email: string | null) {
  const trimmed = name?.trim() ?? "";
  if (trimmed) {
    const parts = trimmed.split(/\s+/).filter(Boolean);
    const letters =
      parts.length >= 2
        ? `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`
        : trimmed.slice(0, 2);
    return letters.toLocaleUpperCase("de-DE");
  }
  const local = (email ?? "").split("@")[0] ?? "";
  const compact = local.replace(/[^0-9A-Za-zÄÖÜäöüß]/g, "");
  const fallback = (compact || local).slice(0, 2);
  return fallback ? fallback.toLocaleUpperCase("de-DE") : "•";
}

export function accountLabel(name: string | null, email: string | null) {
  const trimmed = name?.trim() ?? "";
  if (trimmed) return trimmed;
  return email?.trim() || "";
}
