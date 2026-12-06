import { catalogMode } from "@/lib/live-catalog";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Globale Hinweisleiste und Footer-Zusatz nur im Katalogmodus sample.
 * Im Live-Modus bleiben sie aus, auch wenn der Export noch Beispielseiten enthält:
 * die Karten tragen „Beispiel“, die Beispiel-Detailseite ihr eigenes Banner.
 */
export function showSampleNotices(mode: "live" | "sample" = catalogMode(isSupabaseConfigured())) {
  return mode === "sample";
}
