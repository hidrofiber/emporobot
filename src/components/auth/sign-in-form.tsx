"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";
import { emailProblem } from "@/lib/auth/form";
import { AUTH_NEXT_KEY, safeNextPath } from "@/lib/auth/redirect";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AuthCard } from "./auth-card";
import { GoogleMark } from "./google-mark";
import { PasswordField } from "./password-field";

export function SignInForm() {
  const t = useTranslations("auth");
  const auth = useAuth();
  if (!auth.enabled) {
    return (
      <AuthCard title={t("signInTitle")}>
        <p className="auth-off">{t("unavailable")}</p>
      </AuthCard>
    );
  }
  return <SignInFields />;
}

function SignInFields() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const auth = useAuth();
  const emailId = useId();
  const formErrorId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [failed, setFailed] = useState(0);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (failed > 0) passwordRef.current?.focus();
  }, [failed]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const emailIssue = emailProblem(email);
    if (emailIssue === "missing") {
      setEmailError(t("emailMissing"));
      setFailed(0);
      return;
    }
    if (emailIssue === "invalid") {
      setEmailError(t("emailInvalid"));
      setFailed(0);
      return;
    }
    if (!password) {
      setEmailError(null);
      setPasswordError(t("passwordMissing"));
      setFailed(0);
      return;
    }
    setPasswordError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setPending(true);
    setEmailError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setPending(false);
    if (error) {
      setFailed((value) => value + 1);
      return;
    }
    setFailed(0);
    router.replace(currentNext());
  }

  const credentialsFailed = failed > 0;
  const passwordDescribed =
    [passwordError ? passwordErrorId : null, credentialsFailed ? formErrorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <AuthCard title={t("signInTitle")}>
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
            autoComplete="username"
            required
            spellCheck={false}
            aria-invalid={emailError || credentialsFailed ? true : undefined}
            aria-describedby={emailError ? emailErrorId : credentialsFailed ? formErrorId : undefined}
          />
          {emailError ? (
            <p id={emailErrorId} className="auth-error" role="status">
              {emailError}
            </p>
          ) : null}
        </div>
        <PasswordField
          name="password"
          label={t("passwordLabel")}
          autoComplete="current-password"
          invalid={credentialsFailed || passwordError != null}
          describedBy={passwordDescribed}
          showLabel={t("showPassword")}
          hideLabel={t("hidePassword")}
          inputRef={passwordRef}
        />
        {passwordError ? (
          <p id={passwordErrorId} className="auth-error" role="status">
            {passwordError}
          </p>
        ) : null}
        <p className="auth-switch">
          <Link href="/passwort-vergessen">{t("forgot")}</Link>
        </p>
        {credentialsFailed ? (
          <p id={formErrorId} className="auth-error" role="status">
            {t("signInFailed")}
          </p>
        ) : null}
        <button className="btn btn-primary shape-ctrl auth-submit" type="submit" disabled={pending}>
          {t("signInSubmit")}
        </button>
        <p className="auth-or" role="separator">
          <span>{t("or")}</span>
        </p>
        <button
          className="btn btn-ghost shape-ctrl auth-google"
          type="button"
          onClick={() => {
            const next = currentNext();
            if (next === "/") window.sessionStorage.removeItem(AUTH_NEXT_KEY);
            else window.sessionStorage.setItem(AUTH_NEXT_KEY, next);
            void auth.signInWithGoogle(locale);
          }}
        >
          <GoogleMark />
          <span>{t("googleSignIn")}</span>
        </button>
      </form>
      <p className="auth-switch">
        {t("noAccount")} <Link href="/registrieren">{t("registerLink")}</Link>
      </p>
    </AuthCard>
  );
}

function currentNext() {
  const params = new URLSearchParams(window.location.search);
  return safeNextPath(params.get("next")) ?? "/";
}
