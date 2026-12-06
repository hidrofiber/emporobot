"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";
import { readStoredNext } from "@/lib/auth/redirect";
import {
  clearSignupConsent,
  readSignupConsent,
  type SignupConsent,
} from "@/lib/auth/signup-consent";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AuthCard } from "./auth-card";

export function ProfileConsent() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"loading" | "form" | "done" | "working">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.userId) return;
    let cancel = false;
    void (async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const existing = await supabase.from("profiles").select("id").eq("id", auth.userId).maybeSingle();
      if (cancel) return;
      if (existing.data) {
        setMode("done");
        return;
      }
      const stored = readSignupConsent(window.sessionStorage);
      if (!stored) {
        setMode("form");
        return;
      }
      setMode("working");
      const saved = await createProfile(stored, auth.name);
      if (cancel) return;
      clearSignupConsent(window.sessionStorage);
      if (!saved) {
        setError(t("finishFailed"));
        setMode("form");
        return;
      }
      router.replace(readStoredNext(window.sessionStorage) ?? "/");
    })();
    return () => {
      cancel = true;
    };
  }, [auth.name, auth.userId, router, t]);

  if (mode === "loading" || mode === "working") {
    return (
      <AuthCard title={t("finishTitle")}>
        <p className="auth-note" role="status">
          {t("finishWorking")}
        </p>
      </AuthCard>
    );
  }

  if (mode === "done") {
    return (
      <AuthCard title={t("finishTitle")}>
        <p className="form-lead">{t("alreadySignedIn")}</p>
        <p className="auth-switch">
          <Link href="/">{t("finishHome")}</Link>
        </p>
      </AuthCard>
    );
  }

  return <ConsentFields locale={locale} initialError={error} displayName={auth.name ?? ""} />;
}

function ConsentFields({
  locale,
  initialError,
  displayName,
}: {
  locale: string;
  initialError: string | null;
  displayName: string;
}) {
  const t = useTranslations("auth");
  const router = useRouter();
  const termsId = useId();
  const ageId = useId();
  const companyId = useId();
  const vatId = useId();
  const termsErrorId = useId();
  const ageErrorId = useId();
  const [accountType, setAccountType] = useState<"privat" | "haendler">("privat");
  const [termsError, setTermsError] = useState<string | null>(null);
  const [ageError, setAgeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(initialError);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const adult = data.get("age") === "on";
    const accepted = data.get("terms") === "on";
    setAgeError(adult ? null : t("ageMissing"));
    setTermsError(accepted ? null : t("consentMissing"));
    setFormError(null);
    if (!adult || !accepted) return;
    const consent: SignupConsent = {
      age: true,
      terms: true,
      sellerType: accountType,
      company: accountType === "haendler" ? String(data.get("company_name") ?? "").trim() : "",
      vat: accountType === "haendler" ? String(data.get("vat_id") ?? "").trim() : "",
      locale: locale === "en" ? "en" : "de",
      displayName,
    };
    setPending(true);
    const saved = await createProfile(consent, displayName);
    setPending(false);
    if (!saved) {
      setFormError(t("finishFailed"));
      return;
    }
    clearSignupConsent(window.sessionStorage);
    router.replace(readStoredNext(window.sessionStorage) ?? "/");
  }

  return (
    <AuthCard title={t("finishTitle")}>
      <p className="form-lead">{t("finishLead")}</p>
      <form className="auth-form" noValidate onSubmit={(event) => void onSubmit(event)}>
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
        <ConsentBoxes
          ageId={ageId}
          termsId={termsId}
          ageError={ageError}
          termsError={termsError}
          ageErrorId={ageErrorId}
          termsErrorId={termsErrorId}
        />
        {formError ? (
          <p className="auth-error" role="status">
            {formError}
          </p>
        ) : null}
        <button className="btn btn-primary shape-ctrl auth-submit" type="submit" disabled={pending}>
          {t("finishSubmit")}
        </button>
      </form>
    </AuthCard>
  );
}

export function ConsentBoxes({
  ageId,
  termsId,
  ageError,
  termsError,
  ageErrorId,
  termsErrorId,
}: {
  ageId: string;
  termsId: string;
  ageError: string | null;
  termsError: string | null;
  ageErrorId: string;
  termsErrorId: string;
}) {
  const t = useTranslations("auth");
  return (
    <>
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
    </>
  );
}

async function createProfile(consent: SignupConsent, fallbackName: string | null) {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;
  const displayName = consent.displayName.trim() || fallbackName?.trim() || "";
  const { error } = await supabase.rpc("complete_own_profile", {
    p_age_confirmed: true,
    p_terms_accepted: true,
    p_seller_type: consent.sellerType,
    p_company_name: consent.company,
    p_vat_id: consent.vat,
    p_locale: consent.locale,
    p_display_name: displayName,
  });
  return !error;
}
