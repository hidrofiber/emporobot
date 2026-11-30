/** Ein Salt pro UTC-Tag, nur im Speicher der Function. */
export function createSaltCache() {
  let entry: { day: string; salt: string } | null = null;
  return {
    async saltFor(day: string, load: (day: string) => Promise<string>): Promise<string> {
      if (entry?.day === day && entry.salt) return entry.salt;
      const salt = await load(day);
      if (!salt) throw new Error("empty_salt");
      entry = { day, salt };
      return salt;
    },
  };
}
