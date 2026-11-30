/** Hängt den Beacon nur ein, wenn das Flag beim Build genau „1“ ist und die Supabase-URL steht. Sonst kein Client-Chunk. */
export async function AnalyticsGate() {
  if (process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !== "1") return null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  if (!supabaseUrl) return null;
  const { AnalyticsBeacon } = await import("./analytics-beacon");
  return <AnalyticsBeacon supabaseUrl={supabaseUrl} />;
}
