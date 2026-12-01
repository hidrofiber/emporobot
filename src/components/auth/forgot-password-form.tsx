"use client";

import { useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";
import { emailProblem } from "@/lib/auth/form";
import { browserAuthPageUrl } from "@/lib/auth/redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AuthCard } from "./auth-card";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const auth = useAuth();
  if (!auth.enabled) {
    return (
      <AuthCard title={t("forgotTitle")}>
        <p className="auth-off">{t("unavailable")}</p>
      </AuthCard>
    );
  }
  return <ForgotFields />;
}

function ForgotFields() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const emailId = useId();
  const emailErrorId = useId();
  const [emailError, setEmailError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    const issue = emailProblem(email);
    if (issue === "missing") {
      setEmailError(t("emailMissing"));
      return;
    }
    if (issue === "invalid") {
      setEmailError(t("emailInvalid"));
      return;
    }
    setEmailError(null);
    setPending(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: browserAuthPageUrl(locale, "passwort-zuruecksetzen"),
        });
      }
    } catch {
      // Immer dieselbe Ansicht, damit die Antwort kein Konto verrät.
    } finally {
      setPending(false);
      setSent(true);
    }
  }

  if (sent) {
    return (
      <AuthCard title={t("forgotSentTitle")}>
        <p className="form-lead" role="status">
          {t("forgotSentBody")}
        </p>
        <p className="auth-switch">
          <Link href="/anmelden">{t("signInLink")}</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("forgotTitle")}>
      <p className="form-lead">{t("forgotLead")}</p>
      <form className="auth-form" noValidate onSubmit={(event) => void onSubmit(event)}>
        <noscript>
          <p className="auth-off">{t("needsScript")}</p>
        </noscript>
        <div className="fld">
          <label htmlFor={emailId}>{t("emailLabel")}</label>
          <input
            id={emailId}
            className="input shape-ctrl"
            name="email"
            type="email"
            autoComplete="email"
            required
            spellCheck={false}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? emailErrorId : undefined}
          />
          {emailError ? (
            <p id={emailErrorId} className="auth-error" role="status">
              {emailError}
            </p>
          ) : null}
        </div>
        <button className="btn btn-primary shape-ctrl auth-submit" type="submit" disabled={pending}>
          {t("forgotSubmit")}
        </button>
      </form>
      <p className="auth-switch">
        <Link href="/anmelden">{t("signInLink")}</Link>
      </p>
    </AuthCard>
  );
}
