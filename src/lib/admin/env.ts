export type PublicEnv = Record<string, string | undefined>;

/**
 * Ohne Override liest der Client die Werte als literale `process.env.NEXT_PUBLIC_*`.
 * Next ersetzt nur diese Schreibweise im Bundle. Ein gesammeltes process.env-Objekt bleibt im Browser leer.
 */
export function readAdminPublicEnv(env?: PublicEnv): { url: string; anonKey: string } | null {
  const url = (env ? env.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL)?.trim() ?? "";
  const anonKey = (env ? env.NEXT_PUBLIC_SUPABASE_ANON_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim() ?? "";
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
