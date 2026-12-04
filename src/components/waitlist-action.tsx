"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/beacon";
import { localeHome, postWaitlistToken, type WaitlistTokenKind } from "@/lib/waitlist/client";

export function WaitlistAction({ kind }: { kind: WaitlistTokenKind }) {
  const t = useTranslations(kind === "confirm" ? "waitlistConfirm" : "waitlistUnsubscribe");
  const locale = useLocale();
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const [state, setState] = useState<"working" | "ok" | "failed" | "unconfigured">(
    configured ? "working" : "unconfigured",
  );

  useEffect(() => {
    if (kind === "confirm" && state === "ok") trackEvent("waitlist_confirmed");
  }, [kind, state]);

  useEffect(() => {
    if (!configured) return;
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    const controller = new AbortController();
    void postWaitlistToken(kind, token, { signal: controller.signal }).then((next) => {
      if (!controller.signal.aborted) setState(next);
    });
    return () => controller.abort();
  }, [configured, kind]);

  return (
    <article className="contact-card form-card shape-card min-w-0 w-full max-w-full">
      <h1 className="form-title">{t("title")}</h1>
      <p className="form-lead" role="status">
        {t(state)}
      </p>
      <noscript>
        <p className="form-lead">{t("noscript")}</p>
      </noscript>
      <p>
        <a
          href={localeHome(locale)}
          className="text-accent underline decoration-1 underline-offset-[0.18em] hover:text-accent-hover"
        >
          {t("home")}
        </a>
      </p>
    </article>
  );
}
