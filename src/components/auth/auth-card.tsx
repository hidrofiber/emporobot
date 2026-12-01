"use client";

import { useLayoutEffect, type ReactNode } from "react";
import { hasRecoveryLinkArtifacts, recoveryCleanHref } from "@/lib/auth/recovery";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  useLayoutEffect(() => {
    const href = window.location.href;
    if (!hasRecoveryLinkArtifacts(href)) return;
    window.history.replaceState(window.history.state, "", recoveryCleanHref(href));
  }, []);

  return (
    <section className="auth-card form-card shape-card">
      <h1 className="form-title">{title}</h1>
      {children}
    </section>
  );
}
