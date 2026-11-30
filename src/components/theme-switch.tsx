"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { THEME_CHOICES, type ThemeChoice, nextThemeIndex, readThemeChoice, writeThemeChoice } from "@/lib/theme";

const ICONS = {
  system: Monitor,
  dark: Moon,
  light: Sun,
} as const;

export function ThemeSwitch() {
  const t = useTranslations("nav");
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useLayoutEffect(() => {
    const stored = readThemeChoice();
    // localStorage is unavailable while the server renders. Apply it before paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external theme store
    setChoice(stored);
  }, []);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const root = buttonRef.current?.parentElement;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (root?.contains(target)) return;
      setOpen(false);
    };
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && root?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("focusin", onFocus);
    };
  }, [open]);

  function select(next: ThemeChoice) {
    setChoice(next);
    writeThemeChoice(next);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onMenuKey(event: React.KeyboardEvent<HTMLDivElement>) {
    const next = nextThemeIndex(THEME_CHOICES.indexOf(choice), event.key);
    if (next == null) return;
    event.preventDefault();
    const value = THEME_CHOICES[next] ?? "system";
    setChoice(value);
    writeThemeChoice(value);
    menuRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }

  const Icon = ICONS[choice];
  const labels = {
    system: t("theme.system"),
    dark: t("theme.dark"),
    light: t("theme.light"),
  } as const;

  return (
    <div className="theme-pop">
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn shape-ctrl"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t("theme.label")}, ${labels[choice]}`}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon aria-hidden="true" />
      </button>
      {open ? (
        <div
          id={menuId}
          role="radiogroup"
          aria-label={t("theme.label")}
          ref={menuRef}
          className="theme-menu shape-card"
          onKeyDown={onMenuKey}
        >
          {THEME_CHOICES.map((value) => {
            const ItemIcon = ICONS[value];
            const checked = choice === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => select(value)}
              >
                <ItemIcon aria-hidden="true" size={16} />
                {labels[value]}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
