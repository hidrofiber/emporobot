"use client";

import { useLayoutEffect, type ReactNode } from "react";
import { hasRecoveryLinkArtifacts, recoveryCleanHref } from "@/lib/auth/recovery";

export function AuthCard({
  title,
  children,
  stripAuthUrl = true,
}: {
  title: string;
  children: ReactNode;
  stripAuthUrl?: boolean;
}) {
  useLayoutEffect(() => {
    if (!stripAuthUrl) return;
    const href = window.location.href;
    if (!hasRecoveryLinkArtifacts(href)) return;
    window.history.replaceState(window.history.state, "", recoveryCleanHref(href));
  }, [stripAuthUrl]);

  return (
    <section className="auth-card form-card shape-card">
      <h1 className="form-title">{title}</h1>
      {children}
    </section>
  );
}
