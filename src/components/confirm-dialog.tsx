"use client";

import { useEffect, useId, useRef, useState } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ConfirmDialog({
  open,
  title,
  description,
  consequences,
  confirmLabel,
  cancelLabel,
  busy = false,
  phrase,
  phraseLabel,
  acknowledgeLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  consequences: string[];
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  phrase?: string;
  phraseLabel?: string;
  acknowledgeLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const phraseId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState(false);
  const needsPhrase = Boolean(phrase);
  const ready = !needsPhrase || (typed.trim() === phrase && checked);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const nodes = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => !node.hasAttribute("disabled"));
      if (nodes.length === 0) {
        event.preventDefault();
        return;
      }
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="overlay account-layer" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className="dialog shape-card confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="dialog-head danger">
          <div>
            <h2 id={titleId}>{title}</h2>
            <p>{description}</p>
          </div>
        </div>
        <div className="dialog-body">
          <ul className="consequences">
            {consequences.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {needsPhrase ? (
            <div className="field">
              <label className="flabel" htmlFor={phraseId}>
                {phraseLabel}
              </label>
              <input
                id={phraseId}
                className="input confirm-type shape-ctrl"
                value={typed}
                autoComplete="off"
                onChange={(event) => setTyped(event.target.value)}
              />
            </div>
          ) : null}
          {acknowledgeLabel ? (
            <label className="checkline">
              <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
              <span>{acknowledgeLabel}</span>
            </label>
          ) : null}
          <div className="dialog-foot">
            <button type="button" className="btn btn-ghost shape-ctrl" onClick={onClose}>
              {cancelLabel}
            </button>
            <button type="button" className="btn btn-danger shape-ctrl" disabled={!ready || busy} onClick={onConfirm}>
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
