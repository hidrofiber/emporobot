"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Logo } from "@/components/logo";
import type { AdminCopy } from "@/lib/admin/copy";
import type { AdminPhase, PasswordSetupError } from "@/lib/admin/gate";
import { distributeOtp, passwordErrorField, qrImageSrc } from "@/lib/admin/onboarding";
import { Icon } from "./icons";

export function LoginPanel({
  copy,
  phase,
  notice,
  pending,
  onPassword,
  onCode,
  onSetPassword,
  onEnrollCode,
  onOtherAccount,
  onSignOut,
}: {
  copy: AdminCopy;
  phase: AdminPhase;
  notice: string | null;
  pending: boolean;
  onPassword: (email: string, password: string) => void;
  onCode: (code: string) => void;
  onSetPassword?: (password: string, confirmation: string) => void;
  onEnrollCode?: (code: string) => void;
  onOtherAccount: () => void;
  onSignOut: () => void;
}) {
  const totp = phase.kind === "totp";

  return (
    <main className="login" id="inhalt">
      <div className="login-card shape-card">
        <div className="login-logo">
          <Logo />
        </div>
        {phase.kind === "checking" ? <p role="status">{copy.checking}</p> : null}
        {phase.kind === "unconfigured" ? (
          <>
            <h1>{copy.unconfiguredTitle}</h1>
            <p className="lead" role="status">{copy.unconfigured}</p>
          </>
        ) : null}
        {phase.kind === "unreachable" ? (
          <>
            <h1>{copy.unreachableTitle}</h1>
            <p className="lead" role="status">{copy.unreachable}</p>
          </>
        ) : null}
        {phase.kind === "link-error" ? (
          <>
            <h1>{copy.linkErrorTitle}</h1>
            <p className="lead" role="status">{copy.linkError}</p>
            <button className="btn btn-primary btn-block btn-lg shape-ctrl" type="button" onClick={onSignOut}>{copy.backToLogin}</button>
          </>
        ) : null}
        {phase.kind === "missing-2fa" ? (
          <>
            <h1>{copy.missing2faTitle}</h1>
            <p className="lead" role="status">{copy.missing2fa}</p>
            <button className="btn btn-ghost btn-block shape-ctrl" type="button" onClick={onSignOut}>{copy.signOut}</button>
          </>
        ) : null}
        {phase.kind === "needs-enroll" ? (
          <>
            <h1>{copy.enrollTitle}</h1>
            <p className="lead" role="status">{copy.preparing2fa}</p>
            <button className="btn btn-ghost btn-block shape-ctrl" type="button" onClick={onSignOut}>{copy.signOut}</button>
          </>
        ) : null}
        {phase.kind === "not-admin" ? (
          <>
            <h1>{copy.notAdminTitle}</h1>
            <p className="lead" role="status">{copy.notAdmin}</p>
            <button className="btn btn-ghost btn-block shape-ctrl" type="button" onClick={onSignOut}>{copy.signOut}</button>
          </>
        ) : null}
        {phase.kind === "signed-out" || phase.kind === "password-error" ? (
          <PasswordStep copy={copy} phase={phase} notice={notice} pending={pending} onPassword={onPassword} />
        ) : null}
        {phase.kind === "set-password" ? (
          <PasswordSetup copy={copy} phase={phase} pending={pending} onSetPassword={onSetPassword ?? noop} onOtherAccount={onOtherAccount} onSignOut={onSignOut} />
        ) : null}
        {phase.kind === "enroll-2fa" ? (
          <EnrollStep copy={copy} phase={phase} pending={pending} onEnrollCode={onEnrollCode ?? noop} onOtherAccount={onOtherAccount} onSignOut={onSignOut} />
        ) : null}
        {totp ? (
          <TotpStep copy={copy} phase={phase} pending={pending} onCode={onCode} onOtherAccount={onOtherAccount} />
        ) : null}
      </div>
      <footer className="login-foot">
        <p>{copy.loginFoot}</p>
      </footer>
    </main>
  );
}

function noop() {
  return undefined;
}

function PasswordStep({
  copy,
  phase,
  notice,
  pending,
  onPassword,
}: {
  copy: AdminCopy;
  phase: Extract<AdminPhase, { kind: "signed-out" | "password-error" }>;
  notice: string | null;
  pending: boolean;
  onPassword: (email: string, password: string) => void;
}) {
  const invalid = phase.kind === "password-error";
  const passwordRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (invalid && !pending) passwordRef.current?.focus();
  }, [invalid, pending]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onPassword(String(data.get("email") ?? ""), String(data.get("password") ?? ""));
  };
  return (
    <>
      <div className="step-dot" aria-hidden="true">
        <span className="is-on" />
        <span />
      </div>
      <h1>{copy.loginTitle}</h1>
      <p className="lead">{copy.loginLead}</p>
      {notice ? <p className="ferr" role="status">{notice}</p> : null}
      <form className="stack" onSubmit={submit}>
        <div>
          <label className="flabel" htmlFor="admin-email">{copy.email}</label>
          <input className="input shape-ctrl" id="admin-email" name="email" type="email" autoComplete="username" defaultValue={invalid ? phase.email : ""} required />
        </div>
        <div>
          <label className="flabel" htmlFor="admin-password">{copy.password}</label>
          <input
            ref={passwordRef}
            className="input shape-ctrl"
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={invalid}
            aria-describedby={invalid ? "admin-password-error" : undefined}
            required
          />
          {invalid ? <p className="ferr" id="admin-password-error" role="status">{copy.passwordError}</p> : null}
        </div>
        <button className="btn btn-primary btn-block btn-lg shape-ctrl" type="submit" disabled={pending}>{copy.continue}</button>
      </form>
    </>
  );
}

function PasswordSetup({
  copy,
  phase,
  pending,
  onSetPassword,
  onOtherAccount,
  onSignOut,
}: {
  copy: AdminCopy;
  phase: Extract<AdminPhase, { kind: "set-password" }>;
  pending: boolean;
  onSetPassword: (password: string, confirmation: string) => void;
  onOtherAccount: () => void;
  onSignOut: () => void;
}) {
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const field = passwordErrorField(phase.error);
  useEffect(() => {
    if (pending || !field) return;
    const target = field === "confirm" ? confirmRef.current : passwordRef.current;
    target?.focus();
  }, [field, pending]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSetPassword(String(data.get("password") ?? ""), String(data.get("confirm") ?? ""));
  };
  return (
    <>
      <div className="step-dot" aria-hidden="true">
        <span className="is-on" />
        <span />
      </div>
      <button className="backlink" type="button" onClick={onOtherAccount}>
        <Icon name="back" /> {copy.otherAccount}
      </button>
      <h1>{copy.setPasswordTitle}</h1>
      <p className="lead">{copy.setPasswordLead}</p>
      <form className="stack" onSubmit={submit} noValidate>
        <div>
          <label className="flabel" htmlFor="admin-new-password">{copy.newPassword}</label>
          <input
            ref={passwordRef}
            className="input shape-ctrl"
            id="admin-new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            aria-invalid={field === "password"}
            aria-describedby={field === "password" ? "admin-new-password-error" : undefined}
            required
          />
          {field === "password" ? <PasswordSetupMessage copy={copy} error={phase.error} id="admin-new-password-error" /> : null}
        </div>
        <div>
          <label className="flabel" htmlFor="admin-confirm-password">{copy.confirmPassword}</label>
          <input
            ref={confirmRef}
            className="input shape-ctrl"
            id="admin-confirm-password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={12}
            aria-invalid={field === "confirm"}
            aria-describedby={field === "confirm" ? "admin-confirm-password-error" : undefined}
            required
          />
          {field === "confirm" ? <PasswordSetupMessage copy={copy} error={phase.error} id="admin-confirm-password-error" /> : null}
        </div>
        <button className="btn btn-primary btn-block btn-lg shape-ctrl" type="submit" disabled={pending}>{copy.savePassword}</button>
        <button className="btn btn-ghost btn-block shape-ctrl" type="button" onClick={onSignOut}>{copy.signOut}</button>
      </form>
    </>
  );
}

function PasswordSetupMessage({ copy, error, id }: { copy: AdminCopy; error: PasswordSetupError | null; id: string }) {
  const text = error === "mismatch" ? copy.passwordMismatch : error === "failed" ? copy.passwordFailed : copy.passwordShort;
  return <p className="ferr" id={id} role="status">{text}</p>;
}

function EnrollStep({
  copy,
  phase,
  pending,
  onEnrollCode,
  onOtherAccount,
  onSignOut,
}: {
  copy: AdminCopy;
  phase: Extract<AdminPhase, { kind: "enroll-2fa" }>;
  pending: boolean;
  onEnrollCode: (code: string) => void;
  onOtherAccount: () => void;
  onSignOut: () => void;
}) {
  const firstDigitRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const src = qrImageSrc(phase.qrCode);
  useEffect(() => {
    if (phase.invalid && !pending) firstDigitRef.current?.focus();
  }, [phase.invalid, pending]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onEnrollCode(readOtp(event.currentTarget));
  };
  return (
    <>
      <div className="step-dot" aria-hidden="true">
        <span className="is-done" />
        <span className="is-on" />
      </div>
      <button className="backlink" type="button" onClick={onOtherAccount}>
        <Icon name="back" /> {copy.otherAccount}
      </button>
      <h1>{copy.enrollTitle}</h1>
      <p className="lead">{copy.enrollLead}</p>
      {src ? (
        <div className="qr-well">
          {/* Data-URI von Supabase. Als Bild, damit SVG-Markup nicht ausgeführt wird. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={copy.qrAlt} />
        </div>
      ) : (
        <p className="ferr" role="status">{copy.qrUnavailable}</p>
      )}
      <div className="secret-block">
        <p className="flabel" id="admin-secret-label">{copy.secretLabel}</p>
        <div className="secret-row">
          <p className="secret-code" aria-labelledby="admin-secret-label">{phase.secret}</p>
          <button className="btn btn-ghost shape-ctrl" type="button" onClick={() => void copySecret(phase.secret, setCopied)}>{copy.copySecret}</button>
        </div>
        {copied ? <p className={copied === "yes" ? "fhint" : "ferr"} role="status">{copied === "yes" ? copy.copied : copy.copyFailed}</p> : null}
      </div>
      <form className="stack" onSubmit={submit}>
        <OtpFields copy={copy} invalid={phase.invalid} firstRef={firstDigitRef} labelId="admin-enroll-otp-label" />
        <button className="btn btn-primary btn-block btn-lg shape-ctrl" type="submit" disabled={pending}>{copy.enrollSubmit}</button>
        <button className="btn btn-ghost btn-block shape-ctrl" type="button" onClick={onSignOut}>{copy.signOut}</button>
      </form>
    </>
  );
}

function TotpStep({
  copy,
  phase,
  pending,
  onCode,
  onOtherAccount,
}: {
  copy: AdminCopy;
  phase: Extract<AdminPhase, { kind: "totp" }>;
  pending: boolean;
  onCode: (code: string) => void;
  onOtherAccount: () => void;
}) {
  const firstDigitRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (phase.invalid && !pending) firstDigitRef.current?.focus();
  }, [phase.invalid, pending]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onCode(readOtp(event.currentTarget));
  };
  return (
    <>
      <div className="step-dot" aria-hidden="true">
        <span className="is-done" />
        <span className="is-on" />
      </div>
      <button className="backlink" type="button" onClick={onOtherAccount}>
        <Icon name="back" /> {copy.otherAccount}
      </button>
      <h1>{copy.totpTitle}</h1>
      <p className="lead">{copy.totpLead}</p>
      <form className="stack" onSubmit={submit}>
        <OtpFields copy={copy} invalid={phase.invalid} firstRef={firstDigitRef} labelId="admin-otp-label" />
        <button className="btn btn-primary btn-block btn-lg shape-ctrl" type="submit" disabled={pending}>{copy.submit}</button>
      </form>
    </>
  );
}

function OtpFields({
  copy,
  invalid,
  firstRef,
  labelId,
}: {
  copy: AdminCopy;
  invalid: boolean;
  firstRef: { current: HTMLInputElement | null };
  labelId: string;
}) {
  const errorId = `${labelId}-error`;
  const hintId = `${labelId}-hint`;
  return (
    <div>
      <label className="flabel" id={labelId}>{copy.code}</label>
      <div
        className={invalid ? "otp is-invalid" : "otp"}
        role="group"
        aria-labelledby={labelId}
        aria-describedby={invalid ? `${errorId} ${hintId}` : hintId}
      >
        {[1, 2, 3, 4, 5, 6].map((index) => (
          <input
            key={index}
            ref={index === 1 ? firstRef : undefined}
            className="shape-ctrl"
            name={`d${index}`}
            inputMode="numeric"
            autoComplete={index === 1 ? "one-time-code" : "off"}
            maxLength={1}
            aria-label={copy.digit(index)}
            aria-invalid={invalid}
            onInput={(event) => writeOtp(event.currentTarget, event.currentTarget.value)}
            onPaste={(event) => {
              event.preventDefault();
              writeOtp(event.currentTarget, event.clipboardData.getData("text"));
            }}
          />
        ))}
      </div>
      <p className="fhint" id={hintId}>{copy.totpHint}</p>
      {invalid ? <p className="ferr" id={errorId} role="status">{copy.totpError}</p> : null}
    </div>
  );
}

function readOtp(form: HTMLFormElement) {
  const data = new FormData(form);
  return [1, 2, 3, 4, 5, 6].map((index) => String(data.get(`d${index}`) ?? "")).join("");
}

function writeOtp(input: HTMLInputElement, raw: string) {
  const parent = input.parentElement;
  if (!parent) return;
  const inputs = [...parent.querySelectorAll<HTMLInputElement>("input")];
  const start = Math.max(inputs.indexOf(input), 0);
  const { values, focusIndex } = distributeOtp(inputs.map((item) => item.value), start, raw);
  values.forEach((value, index) => {
    const target = inputs[index];
    if (target) target.value = value;
  });
  inputs[focusIndex]?.focus();
}

async function copySecret(secret: string, setCopied: (value: "yes" | "no") => void) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("clipboard");
    await navigator.clipboard.writeText(secret);
    setCopied("yes");
  } catch {
    setCopied("no");
  }
}
