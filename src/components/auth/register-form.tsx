"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";
import { browserAuthCallbackUrl } from "@/lib/auth/redirect";
import { emailProblem, newPasswordProblem, PASSWORD_MIN_LENGTH, registrationOutcome } from "@/lib/auth/form";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { clearSignupConsent, writeSignupConsent } from "@/lib/auth/signup-consent";
import { AuthCard } from "./auth-card";
import { GoogleMark } from "./google-mark";
import { PasswordField } from "./password-field";
import { ProfileConsent } from "./profile-consent";

const RESEND_SECONDS = 60;

export function RegisterForm() {
  const t = useTranslations("auth");
  const auth = useAuth();
  if (!auth.enabled) {
    return (
      <AuthCard title={t("registerTitle")}>
        <p className="auth-off">{t("unavailable")}</p>
      </AuthCard>
    );
  }
  return <RegisterFields />;
}

function RegisterFields() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const auth = useAuth();
  const emailId = useId();
  const companyId = useId();
  const vatId = useId();
  const termsId = useId();
  const ageId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();
  const termsErrorId = useId();
  const ageErrorId = useId();
  const [accountType, setAccountType] = useState<"privat" | "haendler">("privat");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [ageError, setAgeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("password_confirm") ?? "");
    const accepted = data.get("terms") === "on";
    const adult = data.get("age") === "on";
    const emailIssue = emailProblem(email);
    const passwordIssue = newPasswordProblem(password, confirm);
    setEmailError(emailIssue === "missing" ? t("emailMissing") : emailIssue === "invalid" ? t("emailInvalid") : null);
    setPasswordError(passwordIssue === "short" ? t("passwordHint") : passwordIssue === "mismatch" ? t("passwordMismatch") : null);
    setTermsError(accepted ? null : t("consentMissing"));
    setAgeError(adult ? null : t("ageMissing"));
    setFormError(null);
    if (emailIssue || passwordIssue || !accepted || !adult) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const metadata: Record<string, string> = {
      seller_type: accountType,
      locale,
      age_confirmed: "true",
      terms_accepted: "true",
    };
    if (accountType === "haendler") {
      const company = String(data.get("company_name") ?? "").trim();
      const vat = String(data.get("vat_id") ?? "").trim();
      if (company) metadata.company_name = company;
      if (vat) metadata.vat_id = vat;
    }
    setPending(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: browserAuthCallbackUrl(locale), data: metadata },
      });
      if (registrationOutcome(error, data.user?.identities) === "failed") {
        setFormError(t("registerFailed"));
        return;
      }
      setSentEmail(email);
      setCooldown(RESEND_SECONDS);
    } catch {
      setFormError(t("registerFailed"));
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    if (!sentEmail || cooldown > 0 || pending) return;
    const supabase = getSupabaseBrowserClient();
    setCooldown(RESEND_SECONDS);
    if (!supabase) return;
    try {
      await supabase.auth.resend({
        type: "signup",
        email: sentEmail,
        options: { emailRedirectTo: browserAuthCallbackUrl(locale) },
      });
    } catch {
      // Dieselbe Ansicht, kein Hinweis ob die Adresse bekannt ist.
    }
  }

  if (sentEmail) {
    return (
      <AuthCard title={t("inboxTitle")}>
        <p className="form-lead" role="status">
          {t("inboxBody")}
        </p>
        <button
          className="btn btn-primary shape-ctrl auth-submit"
          type="button"
          disabled={cooldown > 0 || pending}
          onClick={() => void resend()}
        >
          {t("resend")}
        </button>
        {cooldown > 0 ? (
          <p className="auth-note" role="status">
            {t("resendWait", { seconds: cooldown })}
          </p>
        ) : null}
        <p className="auth-switch">
          <Link href="/anmelden">{t("signInLink")}</Link>
        </p>
      </AuthCard>
    );
  }

  if (!auth.ready) {
    return (
      <AuthCard title={t("registerTitle")}>
        <p className="auth-note" role="status">
          {t("callbackBody")}
        </p>
      </AuthCard>
    );
  }

  if (auth.userId) return <ProfileConsent />;

  return (
    <AuthCard title={t("registerTitle")}>
      <form className="auth-form" noValidate onSubmit={(event) => void onSubmit(event)}>
        <noscript>
          <p className="auth-off">{t("needsScript")}</p>
        </noscript>
        <fieldset className="auth-types">
          <legend>{t("accountType")}</legend>
          <label className="auth-choice shape-ctrl">
            <input
              type="radio"
              name="account_type"
              value="privat"
              checked={accountType === "privat"}
              onChange={() => setAccountType("privat")}
            />
            <span>{t("private")}</span>
          </label>
          <label className="auth-choice shape-ctrl">
            <input
              type="radio"
              name="account_type"
              value="haendler"
              checked={accountType === "haendler"}
              onChange={() => setAccountType("haendler")}
            />
            <span>{t("business")}</span>
          </label>
        </fieldset>
        {accountType === "haendler" ? (
          <>
            <div className="fld">
              <label htmlFor={companyId}>{t("companyLabel")}</label>
              <input id={companyId} className="input shape-ctrl" name="company_name" type="text" autoComplete="organization" />
            </div>
            <div className="fld">
              <label htmlFor={vatId}>{t("vatLabel")}</label>
              <input id={vatId} className="input shape-ctrl" name="vat_id" type="text" autoComplete="off" spellCheck={false} />
            </div>
          </>
        ) : null}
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
        <PasswordField
          name="password"
          label={t("passwordLabel")}
          autoComplete="new-password"
          invalid={passwordError != null}
          describedBy={passwordError ? passwordErrorId : undefined}
          hint={t("passwordHint")}
          showLabel={t("showPassword")}
          hideLabel={t("hidePassword")}
          minLength={PASSWORD_MIN_LENGTH}
        />
        <PasswordField
          name="password_confirm"
          label={t("resetConfirm")}
          autoComplete="new-password"
          invalid={passwordError != null}
          describedBy={passwordError ? passwordErrorId : undefined}
          showLabel={t("showPassword")}
          hideLabel={t("hidePassword")}
          minLength={PASSWORD_MIN_LENGTH}
        />
        {passwordError ? (
          <p id={passwordErrorId} className="auth-error" role="status">
            {passwordError}
          </p>
        ) : null}
        <div className="fld">
          <label className="auth-consent" htmlFor={ageId}>
            <input
              id={ageId}
              name="age"
              type="checkbox"
              aria-invalid={ageError ? true : undefined}
              aria-describedby={ageError ? ageErrorId : undefined}
            />
            <span>{t("ageConfirm")}</span>
          </label>
          {ageError ? (
            <p id={ageErrorId} className="auth-error" role="status">
              {ageError}
            </p>
          ) : null}
        </div>
        <div className="fld">
          <label className="auth-consent" htmlFor={termsId}>
            <input
              id={termsId}
              name="terms"
              type="checkbox"
              aria-invalid={termsError ? true : undefined}
              aria-describedby={termsError ? termsErrorId : undefined}
            />
            <span>
              {t("consentBefore")} <Link href="/agb">{t("terms")}</Link> {t("consentMid")}{" "}
              <Link href="/datenschutz">{t("privacy")}</Link>
              {t("consentAfter")}
            </span>
          </label>
          {termsError ? (
            <p id={termsErrorId} className="auth-error" role="status">
              {termsError}
            </p>
          ) : null}
        </div>
        {formError ? (
          <p className="auth-error" role="status">
            {formError}
          </p>
        ) : null}
        <button className="btn btn-primary shape-ctrl auth-submit" type="submit" disabled={pending}>
          {t("registerSubmit")}
        </button>
        <p className="auth-or" role="separator">
          <span>{t("or")}</span>
        </p>
        <button
          className="btn btn-ghost shape-ctrl auth-google"
          type="button"
          onClick={(event) => {
            const form = event.currentTarget.form;
            if (!form) return;
            const data = new FormData(form);
            const accepted = data.get("terms") === "on";
            const adult = data.get("age") === "on";
            setTermsError(accepted ? null : t("consentMissing"));
            setAgeError(adult ? null : t("ageMissing"));
            if (!accepted || !adult) return;
            clearSignupConsent(window.sessionStorage);
            writeSignupConsent(window.sessionStorage, {
              age: true,
              terms: true,
              sellerType: accountType,
              company: accountType === "haendler" ? String(data.get("company_name") ?? "").trim() : "",
              vat: accountType === "haendler" ? String(data.get("vat_id") ?? "").trim() : "",
              locale: locale === "en" ? "en" : "de",
              displayName: "",
            });
            void auth.signInWithGoogle(locale);
          }}
        >
          <GoogleMark />
          <span>{t("googleSignUp")}</span>
        </button>
      </form>
      <p className="auth-switch">
        {t("hasAccount")} <Link href="/anmelden">{t("signInLink")}</Link>
      </p>
    </AuthCard>
  );
}
