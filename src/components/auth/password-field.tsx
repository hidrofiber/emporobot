"use client";

import { useId, useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({
  id,
  name,
  label,
  autoComplete,
  invalid = false,
  describedBy,
  hint,
  showLabel,
  hideLabel,
  inputRef,
  minLength,
}: {
  id?: string;
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  invalid?: boolean;
  describedBy?: string;
  hint?: string;
  showLabel: string;
  hideLabel: string;
  inputRef?: Ref<HTMLInputElement>;
  minLength?: number;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = useId();
  const [visible, setVisible] = useState(false);
  const described = [hint ? hintId : null, describedBy ?? null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="fld">
      <label htmlFor={fieldId}>{label}</label>
      <div className="pw-field">
        <input
          ref={inputRef}
          id={fieldId}
          className="input shape-ctrl"
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={described}
        />
        <button
          type="button"
          className="pw-toggle shape-ctrl"
          aria-pressed={visible}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          <span className="sr">{visible ? hideLabel : showLabel}</span>
        </button>
      </div>
      {hint ? <small id={hintId}>{hint}</small> : null}
    </div>
  );
}
