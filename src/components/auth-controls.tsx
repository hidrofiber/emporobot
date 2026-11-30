"use client";

import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "./auth-provider";

export function AuthControls({ variant }: { variant: "header" | "menu" }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const auth = useAuth();

  if (!auth.enabled) {
    return (
      <span className={variant === "header" ? "is-soon hdr-soon" : "is-soon"}>
        <span className="is-soon-label">{t("loginUnavailable")}</span>
      </span>
    );
  }

  if (auth.email) {
    return (
      <span className={variant === "header" ? "hdr-account" : "auth-row"}>
        <span className="hdr-email" title={auth.email}>
          {auth.email}
        </span>
        <button type="button" className={variant === "header" ? "btn btn-ghost" : undefined} onClick={() => void auth.signOut()}>
          {t("logout")}
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      className={variant === "header" ? "btn btn-ghost login" : undefined}
      onClick={() => void auth.signInWithGoogle(locale)}
    >
      {t("loginGoogle")}
    </button>
  );
}
