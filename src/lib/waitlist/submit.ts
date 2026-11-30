export type WaitlistInsert = (row: {
  email: string;
  locale: string;
}) => Promise<{ error: { code?: string } | null }>;

export type WaitlistSubmitResult = "created" | "duplicate" | "unavailable";

/**
 * Schreibt nur E-Mail und Sprache. Kein .select(): anon darf die Zeile nicht lesen.
 * 23505 ist der eindeutige E-Mail-Schlüssel.
 */
export async function submitWaitlistEntry(
  insert: WaitlistInsert,
  row: { email: string; locale: string },
): Promise<WaitlistSubmitResult> {
  try {
    const { error } = await insert(row);
    if (!error) return "created";
    if (error.code === "23505") return "duplicate";
    return "unavailable";
  } catch {
    return "unavailable";
  }
}
