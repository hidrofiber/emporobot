/** Zähler im Speicher. Am Tageswechsel leer. error_log hat keine Hash-Spalte. */
export function createDailyCap(limit: number) {
  let day = "";
  const counts = new Map<string, number>();
  return {
    allow(key: string, currentDay: string): boolean {
      if (!key) return false;
      if (currentDay !== day) {
        day = currentDay;
        counts.clear();
      }
      const used = counts.get(key) ?? 0;
      if (used >= limit) return false;
      if (!counts.has(key) && counts.size >= 20_000) return false;
      counts.set(key, used + 1);
      return true;
    },
  };
}
