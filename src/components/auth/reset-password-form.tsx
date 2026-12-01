"use client";

import { useId, useLayoutEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/components/auth-provider";
import { newPasswordProblem, PASSWORD_MIN_LENGTH } from "@/lib/auth/form";
import {
  PASSWORD_SAVED_KEY,
  RECOVERY_READY_KEY,
  hasRecoveryLinkArtifacts,
  readRecoveryLink,
  recoveryCleanHref,
  type RecoveryLink,
} from "@/lib/auth/recovery";
import { signOutAndForget } from "@/lib/auth/session-limit";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { AuthCard } from "./auth-card";
import { PasswordField } from "./password-field";

type ResetView = "checking" | "form" | "saved" | "invalid";

let recoveryPending = false;
let stashedLink: RecoveryLink | null = null;
let recoveryExchange: Promise<ResetView> | null = null;

function subscribeRecovery() {
  return () => {};
}

function readRecoveryView(): ResetView {
  if (recoveryPending || stashedLink) return "checking";
  const link = readRecoveryLink(window.location.href);
  if (link.kind !== "none") return "checking";
  if (window.sessionStorage.getItem(PASSWORD_SAVED_KEY) === "1") return "saved";
  if (window.sessionStorage.getItem(RECOVERY_READY_KEY) === "1") return "form";
  return "invalid";
}

function exchangeRecovery(link: Exclude<RecoveryLink, { kind: "none" }>) {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return Promise.resolve<ResetView>("invalid");
  return (async () => {
    const error =
      link.kind === "code"
        ? (await supabase.auth.exchangeCodeForSession(link.code)).error
        : (
            await supabase.auth.setSession({
              access_token: link.accessToken,
              refresh_token: link.refreshToken,
            })
          ).error;
    if (!error) {
      window.sessionStorage.setItem(RECOVERY_READY_KEY, "1");
      return "form" as const;
    }
    const session = await supabase.auth.getSession();
    if (session.data.session) {
      window.sessionStorage.setItem(RECOVERY_READY_KEY, "1");
      return "form" as const;
    }
    window.sessionStorage.removeItem(RECOVERY_READY_KEY);
    return "invalid" as const;
  })();
}

function stripRecoveryArtifacts() {
  const href = window.location.href;
  if (!hasRecoveryLinkArtifacts(href)) return;
  window.history.replaceState(window.history.state, "", recoveryCleanHref(href));
}

function startRecovery(): Promise<ResetView> | null {
  const fromUrl = readRecoveryLink(window.location.href);
  if (fromUrl.kind !== "none") {
    stashedLink = fromUrl;
    recoveryPending = true;
    window.history.replaceState(window.history.state, "", recoveryCleanHref(window.location.href));
    window.sessionStorage.removeItem(PASSWORD_SAVED_KEY);
    const link = fromUrl;
    recoveryExchange = exchangeRecovery(link).finally(() => {
      recoveryPending = false;
      stashedLink = null;
    });
    return recoveryExchange;
  }
  stripRecoveryArtifacts();
  return stashedLink ? recoveryExchange : null;
}

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const auth = useAuth();
  useLayoutEffect(() => {
    // Kind-Effekte laufen zuerst. Im ON-Zustand liest ResetFields den Link, bevor hier etwas passiert.
    if (auth.enabled) return;
    const href = window.location.href;
    if (hasRecoveryLinkArtifacts(href)) {
      window.history.replaceState(window.history.state, "", recoveryCleanHref(href));
    }
  }, [auth.enabled]);
  if (!auth.enabled) {
    return (
      <AuthCard title={t("resetTitle")} stripAuthUrl={false}>
        <p className="auth-off">{t("unavailable")}</p>
      </AuthCard>
    );
  }
  return <ResetFields />;
}

function ResetFields() {
  const t = useTranslations("auth");
  const passwordErrorId = useId();
  const stored = useSyncExternalStore(subscribeRecovery, readRecoveryView, () => "checking" as const);
  const [resolved, setResolved] = useState<ResetView | null>(null);
  const view = resolved ?? stored;
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useLayoutEffect(() => {
    const pending = startRecovery();
    if (!pending) return;
    let cancel = false;
    void pending.then((next) => {
      if (!cancel) setResolved(next);
    });
    return () => {
      cancel = true;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("password_confirm") ?? "");
    const issue = newPasswordProblem(password, confirm);
    setPasswordError(issue === "short" ? t("passwordHint") : issue === "mismatch" ? t("passwordMismatch") : null);
    setFormError(null);
    if (issue) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setPending(false);
      if (error.status === 401 || error.status === 403 || /session|jwt|expired/i.test(error.message)) {
        window.sessionStorage.removeItem(RECOVERY_READY_KEY);
        setResolved("invalid");
        return;
      }
      setFormError(t("resetFailed"));
      return;
    }
    window.sessionStorage.removeItem(RECOVERY_READY_KEY);
    window.sessionStorage.setItem(PASSWORD_SAVED_KEY, "1");
    await signOutAndForget(window.localStorage, () => supabase.auth.signOut());
    setPending(false);
    setResolved("saved");
  }

  if (view === "checking") {
    return (
      <AuthCard title={t("resetTitle")} stripAuthUrl={false}>
        <p className="form-lead" role="status">
          {t("resetChecking")}
        </p>
      </AuthCard>
    );
  }

  if (view === "saved") {
    return (
      <AuthCard title={t("resetSavedTitle")} stripAuthUrl={false}>
        <p className="form-lead" role="status">
          {t("resetSavedBody")}
        </p>
        <p className="auth-switch">
          <Link href="/anmelden" onClick={() => window.sessionStorage.removeItem(PASSWORD_SAVED_KEY)}>
            {t("resetSavedLink")}
          </Link>
        </p>
      </AuthCard>
    );
  }

  if (view === "invalid") {
    return (
      <AuthCard title={t("resetInvalidTitle")} stripAuthUrl={false}>
        <p className="form-lead" role="status">
          {t("resetInvalidBody")}
        </p>
        <p className="auth-switch">
          <Link href="/passwort-vergessen">{t("resetInvalidLink")}</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t("resetTitle")} stripAuthUrl={false}>
      <form className="auth-form" noValidate onSubmit={(event) => void onSubmit(event)}>
        <noscript>
          <p className="auth-off">{t("needsScript")}</p>
        </noscript>
        <PasswordField
          name="password"
          label={t("resetPassword")}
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
        {formError ? (
          <p className="auth-error" role="status">
            {formError}
          </p>
        ) : null}
        <button className="btn btn-primary shape-ctrl auth-submit" type="submit" disabled={pending}>
          {t("resetSubmit")}
        </button>
      </form>
    </AuthCard>
  );
}
