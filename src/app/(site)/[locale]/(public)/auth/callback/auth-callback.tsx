"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";
import { readStoredNext } from "@/lib/auth/redirect";
import { hasRecoveryLinkArtifacts, readRecoveryLink, recoveryCleanHref } from "@/lib/auth/recovery";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function AuthCallback() {
  const t = useTranslations("auth");
  const auth = useAuth();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const href = window.location.href;
    const link = readRecoveryLink(href);
    if (hasRecoveryLinkArtifacts(href)) {
      window.history.replaceState(window.history.state, "", recoveryCleanHref(href));
    }
    if (!auth.enabled) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (link.kind === "code") {
      void supabase.auth.exchangeCodeForSession(link.code).then(({ error }) => {
        if (error) setFailed(true);
      });
      return;
    }
    if (link.kind === "hash") {
      void supabase.auth
        .setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
        .then(({ error }) => {
          if (error) setFailed(true);
        });
    }
  }, [auth.enabled]);

  useEffect(() => {
    if (!auth.enabled || !auth.ready || !auth.email) return;
    router.replace(readStoredNext(window.sessionStorage) ?? "/");
  }, [auth.email, auth.enabled, auth.ready, router]);

  useEffect(() => {
    if (!auth.enabled || !auth.ready || auth.email) return;
    const timer = window.setTimeout(() => setFailed(true), 8000);
    return () => window.clearTimeout(timer);
  }, [auth.email, auth.enabled, auth.ready]);

  const message = !auth.enabled ? t("unavailable") : failed ? t("callbackFailed") : t("callbackBody");

  return (
    <p role="status" aria-live="polite" className={!auth.enabled ? "auth-off" : undefined}>
      {message}
    </p>
  );
}
