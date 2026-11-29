"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";

const links = [
  { href: "/#kategorien" as const, key: "buy" as const },
  { href: "/#warteliste" as const, key: "sell" as const },
  { href: "/#vertrauen" as const, key: "trust" as const },
  { href: "/beispiele" as const, key: "samples" as const },
];

export function SiteHeader() {
  const t = useTranslations("nav");
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("a");
    first?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 h-header overflow-visible border-b border-line-subtle bg-bg-overlay backdrop-blur-[18px]">
      <div className="wrap flex h-full items-center gap-2">
        <Link href="/" className="min-w-0 shrink text-inherit no-underline" aria-label={t("home")}>
          <Logo />
        </Link>
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label={t("primary")}>
          {links.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="rounded-sm px-3 py-2 text-sm font-medium text-ink-secondary no-underline transition-colors duration-fast ease-out hover:bg-accent-muted hover:text-ink"
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <LanguageSwitch />
          <Link
            href="/#warteliste"
            className="hidden min-h-11 items-center rounded-full border border-line-strong px-[0.9rem] font-display text-sm font-medium text-ink no-underline transition-colors duration-fast ease-out hover:border-accent hover:bg-accent-muted lg:inline-flex"
          >
            {t("waitlist")}
          </Link>
          <button
            ref={buttonRef}
            type="button"
            className="grid h-11 w-11 min-h-[44px] min-w-[44px] place-items-center rounded-md border border-line bg-bg-glass lg:hidden"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={t("menu")}
            onClick={() => setOpen((value) => !value)}
          >
            <span aria-hidden="true" className="menu-glyph" />
          </button>
        </div>
      </div>
      <nav
        id={panelId}
        ref={panelRef}
        hidden={!open}
        aria-label={t("mobile")}
        className="absolute top-[calc(100%+var(--space-2))] right-4 z-50 flex w-[min(18rem,calc(100vw-2rem))] flex-col gap-1 rounded-lg border border-line bg-bg-elevated p-3 shadow-md lg:hidden"
      >
        {links.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            onClick={close}
            className="rounded-sm px-3 py-3 text-sm font-medium text-ink no-underline hover:bg-accent-muted"
          >
            {t(item.key)}
          </Link>
        ))}
        <Link
          href="/#warteliste"
          onClick={close}
          className="rounded-sm px-3 py-3 text-sm font-medium text-ink no-underline hover:bg-accent-muted"
        >
          {t("waitlist")}
        </Link>
      </nav>
    </header>
  );
}
