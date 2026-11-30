"use client";

import { ChevronDown, Search } from "lucide-react";
import { Suspense, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { getBasePath } from "@/lib/site";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { ThemeSwitch } from "./theme-switch";

function HeaderSearchForm({
  value,
  onChange,
  onSubmit,
}: {
  value: string;
  onChange?: (value: string) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const market = useTranslations("market");
  const locale = useLocale();
  return (
    <form className="search hdr-search" role="search" method="get" action={`${getBasePath()}/${locale}/suche/`} onSubmit={onSubmit}>
      <div className="search-bar">
        <button className="search-cat" type="button">
          {market("allCategories")}
          <ChevronDown aria-hidden="true" />
        </button>
        <span className="search-ico" aria-hidden="true">
          <Search />
        </span>
        <input
          type="search"
          name="q"
          aria-label={market("searchLabel")}
          placeholder={market("searchPlaceholder")}
          value={onChange ? value : undefined}
          defaultValue={onChange ? undefined : value}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        />
        <button className="btn btn-primary search-go" type="submit" aria-label={market("searchSubmit")}>
          <span className="lbl">{market("searchSubmit")}</span>
          <Search aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

function onSearchPage(pathname: string) {
  return pathname.replace(/\/$/, "") === "/suche";
}

function HeaderSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const paramQ = onSearchPage(pathname) ? (params.get("q") ?? "") : "";
  const [value, setValue] = useState(paramQ);
  const [synced, setSynced] = useState(paramQ);
  if (synced !== paramQ) {
    setSynced(paramQ);
    setValue(paramQ);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(onSearchPage(pathname) ? params.toString() : "");
    const query = value.trim();
    if (query) next.set("q", query);
    else next.delete("q");
    next.delete("seite");
    const qs = next.toString();
    router.push(qs ? { pathname: "/suche", query: qs } : "/suche");
  }

  return <HeaderSearchForm value={value} onChange={setValue} onSubmit={onSubmit} />;
}

export function SiteHeader() {
  const t = useTranslations("nav");
  const market = useTranslations("market");
  const pathname = usePathname();
  const locale = useLocale();
  const showSearch = pathname !== "/";
  const [pageCategory, setPageCategory] = useState<string | null>(null);
  useEffect(() => {
    const value = document.querySelector("[data-active-category]")?.getAttribute("data-active-category") ?? null;
    // The category lives on the page, which commits in the same navigation as this header.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPageCategory(value);
  }, [pathname]);
  const activeCategory = pageCategory ?? (pathname === "/" ? "all" : "");
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const root = buttonRef.current?.closest("header");
    const first = panelRef.current?.querySelector<HTMLElement>("a, button");
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || root?.contains(event.target)) return;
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

  return (
    <header className="hdr">
      <div className="wrap hdr-row">
        <Link href="/" className="brand" aria-label={t("home")}>
          <Logo priority />
        </Link>
        {showSearch ? (
          <Suspense fallback={<HeaderSearchForm value="" />}>
            <HeaderSearch />
          </Suspense>
        ) : null}
        <nav className="hdr-nav" aria-label={t("primary")}>
          <Link href="/beispiele" className="hdr-link">
            {t("samples")}
          </Link>
          <button type="button" className="hdr-link">
            {t("wishlist")}
            <span className="sr">, {t("soon")}</span>
          </button>
          <button type="button" className="hdr-link">
            {t("messages")}
            <span className="sr">, {t("soon")}</span>
          </button>
          <ThemeSwitch />
          <span className="hdr-locale shape-badge">
            <LanguageSwitch />
            <span aria-hidden="true">·</span>
            <span>{t("currencyValue")}</span>
          </span>
          <button type="button" className="btn btn-ghost login shape-ctrl">
            {t("login")}
            <span className="sr">, {t("soon")}</span>
          </button>
          <Link className="btn btn-solid sell shape-ctrl" href="/inserat">
            {t("sellCta")}
          </Link>
          <button
            ref={buttonRef}
            type="button"
            className="icon-btn menu shape-ctrl"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={t("menu")}
            onClick={() => setOpen((value) => !value)}
          >
            <span className="sr">{t("menu")}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </nav>
      </div>
      <nav className="catnav" aria-label={market("categoriesLabel")}>
        <a href="#kategorien" aria-current={activeCategory === "all" ? "page" : undefined}>
          {market("allCategories")}
        </a>
        {CATEGORY_ORDER.map((id) => (
          <a
            key={id}
            href={`${getBasePath()}/${locale}/suche/?kategorie=${id}`}
            aria-current={activeCategory === id ? "page" : undefined}
          >
            {market(`categories.${id}`)}
          </a>
        ))}
        <a href={`${getBasePath()}/${locale}/suche/`}>{market("partsCategory")}</a>
        <span className="catnav-note">{market("categoryNote")}</span>
      </nav>
      <nav id={panelId} ref={panelRef} hidden={!open} aria-label={t("mobile")} className="mobile-panel shape-card">
        <Link href="/beispiele" onClick={() => setOpen(false)}>
          {t("samples")}
        </Link>
        <button type="button" onClick={() => setOpen(false)}>
          {t("wishlist")}
          <span className="sr">, {t("soon")}</span>
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          {t("messages")}
          <span className="sr">, {t("soon")}</span>
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          {t("login")}
          <span className="sr">, {t("soon")}</span>
        </button>
        <Link href="/inserat" onClick={() => setOpen(false)}>
          {t("sellCta")}
        </Link>
        <div style={{ padding: "var(--space-3)" }}>
          <LanguageSwitch />
        </div>
      </nav>
    </header>
  );
}
