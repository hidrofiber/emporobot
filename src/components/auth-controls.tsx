"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { accountInitials, accountLabel } from "@/lib/auth/initials";
import { useAuth } from "./auth-provider";

export function AuthControls({
  variant,
  onNavigate,
}: {
  variant: "header" | "menu";
  onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const auth = useAuth();
  const label = accountLabel(auth.name, auth.email);
  const initials = accountInitials(auth.name, auth.email);
  const accountName = label.includes(initials) ? label : `${initials}, ${label}`;

  if (auth.email) {
    if (variant === "header") {
      return (
        <span className="hdr-account">
          <Link href="/konto" className="hdr-initials" title={label} aria-label={accountName}>
            {initials}
          </Link>
          <button type="button" className="btn btn-ghost login" onClick={() => void auth.signOut()}>
            {t("logout")}
          </button>
        </span>
      );
    }
    return (
      <div className="auth-menu">
        <Link href="/konto" className="hdr-initials" title={label} aria-label={accountName} onClick={onNavigate}>
          {initials}
        </Link>
        <button type="button" onClick={() => void auth.signOut()}>
          {t("logout")}
        </button>
      </div>
    );
  }

  if (variant === "header") {
    return (
      <Link href="/anmelden" className="btn btn-ghost login">
        {t("login")}
      </Link>
    );
  }

  return (
    <>
      <Link href="/anmelden" onClick={onNavigate}>
        {t("login")}
      </Link>
      <Link href="/registrieren" onClick={onNavigate}>
        {t("register")}
      </Link>
    </>
  );
}
