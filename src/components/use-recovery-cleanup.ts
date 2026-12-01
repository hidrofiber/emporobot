"use client";

import { useEffect } from "react";
import { hasRecoveryLinkArtifacts, recoveryCleanHref } from "@/lib/auth/recovery";

export function useRecoveryCleanup() {
  useEffect(() => {
    const href = window.location.href;
    if (!hasRecoveryLinkArtifacts(href)) return;
    window.history.replaceState(window.history.state, "", recoveryCleanHref(href));
  }, []);
}
