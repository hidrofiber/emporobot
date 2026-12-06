import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import type { OpsCopy } from "@/lib/admin/ops-copy";
import { Icon, type IconName } from "./icons";

const clockListeners = new Set<() => void>();
let clock = 0;

function startClock() {
  if (clock !== 0 || typeof window === "undefined") return;
  clock = Date.now();
  window.setInterval(() => {
    clock = Date.now();
    for (const listener of clockListeners) listener();
  }, 30_000);
}

function subscribeClock(listener: () => void) {
  startClock();
  clockListeners.add(listener);
  return () => {
    clockListeners.delete(listener);
  };
}

export function useClock() {
  return useSyncExternalStore(subscribeClock, () => {
    startClock();
    return clock;
  }, () => 0);
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty shape-card">
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}

export function SearchField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="search shape-ctrl">
      <span className="sr-only">{label}</span>
      <Icon name="search" />
      <input type="search" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select className="select shape-ctrl" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
}

export function Badge({ kind, icon, children }: { kind: string; icon?: IconName; children: ReactNode }) {
  return (
    <span className={`badge ${kind} shape-pill`}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </span>
  );
}

export function PendingCard({
  copy,
  title,
  body,
  when,
  ready,
  busy,
  onConfirm,
  onWithdraw,
}: {
  copy: OpsCopy;
  title: string;
  body: string;
  when: string;
  ready: boolean;
  busy: boolean;
  onConfirm: () => void;
  onWithdraw: () => void;
}) {
  return (
    <div className="pending shape-card">
      <h3><Icon name="clock" /> {title}</h3>
      <p>{body}</p>
      <p className="when">{copy.availableFrom} {when} {copy.berlin}</p>
      <div className="actions">
        <button className="btn btn-solid shape-ctrl" type="button" disabled={!ready || busy} aria-disabled={!ready || busy} onClick={onConfirm}>
          <Icon name="check" /> {copy.confirmNow}
        </button>
        <button className="btn btn-ghost shape-ctrl" type="button" disabled={busy} onClick={onWithdraw}>{copy.withdraw}</button>
      </div>
    </div>
  );
}

export function ReasonDialog({
  copy,
  title,
  body,
  reason,
  onReason,
  confirmLabel,
  danger,
  busy,
  error,
  confirmDisabled,
  onCancel,
  onConfirm,
  children,
}: {
  copy: OpsCopy;
  title: string;
  body: string;
  reason: string;
  onReason: (value: string) => void;
  confirmLabel: string;
  danger?: boolean;
  busy: boolean;
  error: string | null;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  const titleId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="overlay is-open" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="dialog shape-card">
        <div className={danger ? "dialog-head danger" : "dialog-head"}>
          <div className={danger ? "dialog-ico shape-ctrl" : "dialog-ico warn shape-ctrl"}><Icon name={danger ? "alert" : "download"} /></div>
          <div>
            <h2 id={titleId}>{title}</h2>
            <p>{body}</p>
          </div>
        </div>
        <form
          className="dialog-body"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm();
          }}
        >
          {children}
          <label className="flabel" htmlFor={`${titleId}-reason`}>{copy.reason}</label>
          <textarea id={`${titleId}-reason`} ref={field} className="textarea shape-ctrl" value={reason} required minLength={1} onChange={(event) => onReason(event.target.value)} />
          {error ? <p className="ferr" role="status">{error}</p> : null}
          <div className="dialog-foot">
            <button className="btn btn-ghost shape-ctrl" type="button" onClick={onCancel}>{copy.cancel}</button>
            <button className={danger ? "btn btn-danger shape-ctrl" : "btn btn-solid shape-ctrl"} type="submit" disabled={busy || reason.trim().length === 0 || confirmDisabled}>{confirmLabel}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
