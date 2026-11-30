/**
 * Öffentliche Supabase-Werte. Beide müssen gesetzt sein, sonst bleiben
 * Anmeldung und Warteliste aus. Der Build darf ohne sie durchlaufen.
 * Nur der Publishable Key (sb_publishable_…), nie ein Secret.
 */
export function supabasePublicConfig(): { url: string; anonKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured() {
  return supabasePublicConfig() !== null;
}
