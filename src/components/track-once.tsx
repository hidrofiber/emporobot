"use client";

import { useEffect } from "react";
import { trackEvent, type TrackFields } from "@/lib/analytics/beacon";
import type { AnalyticsEventName } from "@/lib/analytics/constants";

/** Ein cookieloses First-Party-Ereignis. Ohne Flag, offline oder im Admin passiert nichts. */
export function TrackOnce({ event, fields }: { event: AnalyticsEventName; fields?: TrackFields }) {
  const term = fields?.search_term ?? "";
  const results = fields?.result_count;
  const path = fields?.path ?? "";
  useEffect(() => {
    const next: TrackFields = {};
    if (term) next.search_term = term;
    if (typeof results === "number") next.result_count = results;
    if (path) next.path = path;
    trackEvent(event, next);
  }, [event, term, results, path]);
  return null;
}
