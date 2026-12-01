"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";

export function AuthCallback() {
  const t = useTranslations("auth");
  const auth = useAuth();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!auth.enabled || !auth.ready || !auth.email) return;
    router.replace("/");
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
