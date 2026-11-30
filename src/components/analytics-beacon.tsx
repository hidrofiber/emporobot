"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { bindPageAnalytics } from "@/lib/analytics/beacon";

/** Kein Markup. Eine Seitenansicht pro Route, Fehler nur bei aktivem Flag. */
export function AnalyticsBeacon({ supabaseUrl }: { supabaseUrl: string }) {
  const pathname = usePathname();
  useEffect(() => {
    return bindPageAnalytics(supabaseUrl);
  }, [pathname, supabaseUrl]);
  return null;
}
