"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { Logo } from "@/components/logo";
import type { AdminCopy } from "@/lib/admin/copy";
import type { AdminPhase } from "@/lib/admin/gate";
import { Icon } from "./icons";

export function LoginPanel({
  copy,
  phase,
  notice,
  pending,
  onPassword,
  onCode,
  onOtherAccount,
  onSignOut,
}: {
  copy: AdminCopy;
  phase: AdminPhase;
  notice: string | null;
  pending: boolean;
  onPassword: (email: string, password: string) => void;
  onCode: (code: string) => void;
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
        {phase.kind === "missing-2fa" ? (
          <>
            <h1>{copy.missing2faTitle}</h1>
            <p className="lead" role="status">{copy.missing2fa}</p>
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
    const data = new FormData(event.currentTarget);
    const code = [1, 2, 3, 4, 5, 6].map((index) => String(data.get(`d${index}`) ?? "")).join("");
    onCode(code);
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
        <div>
          <label className="flabel" id="admin-otp-label">{copy.code}</label>
          <div
            className={phase.invalid ? "otp is-invalid" : "otp"}
            role="group"
            aria-labelledby="admin-otp-label"
            aria-describedby={phase.invalid ? "admin-otp-error admin-otp-hint" : "admin-otp-hint"}
          >
            {[1, 2, 3, 4, 5, 6].map((index) => (
              <input
                key={index}
                ref={index === 1 ? firstDigitRef : undefined}
                className="shape-ctrl"
                name={`d${index}`}
                inputMode="numeric"
                autoComplete={index === 1 ? "one-time-code" : "off"}
                maxLength={1}
                aria-label={copy.digit(index)}
                aria-invalid={phase.invalid}
                onInput={(event) => advanceOtp(event.currentTarget)}
              />
            ))}
          </div>
          <p className="fhint" id="admin-otp-hint">{copy.totpHint}</p>
          {phase.invalid ? <p className="ferr" id="admin-otp-error" role="status">{copy.totpError}</p> : null}
        </div>
        <button className="btn btn-primary btn-block btn-lg shape-ctrl" type="submit" disabled={pending}>{copy.submit}</button>
      </form>
    </>
  );
}

function advanceOtp(input: HTMLInputElement) {
  const digits = input.value.replace(/\D/g, "");
  if (digits.length > 1) {
    const inputs = [...input.parentElement!.querySelectorAll("input")];
    const start = inputs.indexOf(input);
    digits.split("").forEach((digit, offset) => {
      const target = inputs[start + offset];
      if (target) target.value = digit;
    });
    inputs[Math.min(start + digits.length, inputs.length - 1)]?.focus();
    return;
  }
  input.value = digits;
  if (digits && input.nextElementSibling instanceof HTMLInputElement) input.nextElementSibling.focus();
}
