"use client";

import { ChevronDown, Search } from "lucide-react";
import { Suspense, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { partsSearchQuery } from "@/lib/search-query";
import { getBasePath } from "@/lib/site";
import { AuthControls } from "./auth-controls";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { ThemeSwitch } from "./theme-switch";
import { UnavailableNote } from "./unavailable-note";

function isCategoryId(value: string): value is CategoryId {
  return (CATEGORY_ORDER as readonly string[]).includes(value);
}

function HeaderSearchForm({
  value,
  category = "",
  onChange,
  onCategory,
  onSubmit,
  compactAll = true,
}: {
  value: string;
  category?: string;
  onChange?: (value: string) => void;
  onCategory?: (value: string) => void;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  compactAll?: boolean;
}) {
  const market = useTranslations("market");
  const locale = useLocale();
  const controlled = Boolean(onChange);
  const selected = isCategoryId(category) ? category : "";
  return (
    <form className="search hdr-search" role="search" method="get" action={`${getBasePath()}/${locale}/suche/`} onSubmit={onSubmit}>
      <div className="search-bar">
        <label className="search-cat">
          <span className="sr">{market("filterCategory")}</span>
          <select
            name="kategorie"
            value={controlled ? selected : undefined}
            defaultValue={controlled ? undefined : ""}
            onChange={onCategory ? (event) => onCategory(event.target.value) : undefined}
          >
            <option value="">{compactAll ? market("allCategoriesShort") : market("allCategories")}</option>
            {CATEGORY_ORDER.map((id) => (
              <option key={id} value={id}>
                {market(`categories.${id}`)}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
        <span className="search-ico" aria-hidden="true">
          <Search />
        </span>
        <span className="search-input">
          <input
            type="search"
            name="q"
            aria-label={market("searchLabel")}
            placeholder={market("searchPlaceholder")}
            value={controlled ? value : undefined}
            defaultValue={controlled ? undefined : value}
            onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          />
          <span className="ph-short" aria-hidden="true">
            {market("searchPlaceholderShort")}
          </span>
          <span className="ph-select" aria-hidden="true">
            {market("searchPlaceholderSelect")}
          </span>
        </span>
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

function useCompactCategoryLabel() {
  // „Alle“ steht schon im HTML. matchMedia tauscht erst ab 1280 px auf die lange Form,
  // damit der Select beim Laden keine Ellipse zeigt.
  const [compact, setCompact] = useState(true);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1280px)");
    const apply = () => setCompact(!wide.matches);
    apply();
    wide.addEventListener("change", apply);
    return () => wide.removeEventListener("change", apply);
  }, []);
  return compact;
}

function HeaderSearch() {
  const compactAll = useCompactCategoryLabel();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const paramQ = onSearchPage(pathname) ? (params.get("q") ?? "") : "";
  const rawCategory = onSearchPage(pathname) ? (params.get("kategorie") ?? "") : "";
  const paramCategory = isCategoryId(rawCategory) ? rawCategory : "";
  const [value, setValue] = useState(paramQ);
  const [synced, setSynced] = useState(paramQ);
  const [category, setCategory] = useState(paramCategory);
  const [syncedCategory, setSyncedCategory] = useState(paramCategory);
  if (synced !== paramQ) {
    setSynced(paramQ);
    setValue(paramQ);
  }
  if (syncedCategory !== paramCategory) {
    setSyncedCategory(paramCategory);
    setCategory(paramCategory);
  }

  function publish(nextQuery: string, nextCategory: string) {
    const next = new URLSearchParams(onSearchPage(pathname) ? params.toString() : "");
    const query = nextQuery.trim();
    if (query) next.set("q", query);
    else next.delete("q");
    if (isCategoryId(nextCategory)) next.set("kategorie", nextCategory);
    else next.delete("kategorie");
    next.delete("seite");
    const qs = next.toString();
    router.push(qs ? { pathname: "/suche", query: qs } : "/suche");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const picked = String(data.get("kategorie") ?? category);
    publish(value, picked);
  }

  return (
    <HeaderSearchForm
      value={value}
      category={category}
      onChange={setValue}
      onCategory={(next) => {
        setCategory(next);
        publish(value, next);
      }}
      onSubmit={onSubmit}
      compactAll={compactAll}
    />
  );
}

function PartsAnchor({ active = false }: { active?: boolean }) {
  const market = useTranslations("market");
  const locale = useLocale();
  return (
    <a href={`${getBasePath()}/${locale}/suche/?${partsSearchQuery()}`} aria-current={active ? "page" : undefined}>
      {market("partsCategory")}
      <span className="sr">. {market("partsFilterHint")}</span>
    </a>
  );
}

function PartsCategoryLink() {
  const pathname = usePathname();
  const params = useSearchParams();
  const active = onSearchPage(pathname) && params.toString() === partsSearchQuery();
  return <PartsAnchor active={active} />;
}

export function SiteHeader({ banner = null }: { banner?: ReactNode }) {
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
      {banner}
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
          <UnavailableNote className="hdr-soon" label={t("wishlist")} soon={t("soon")} />
          <UnavailableNote className="hdr-soon" label={t("messages")} soon={t("soon")} />
          <ThemeSwitch />
          <span className="hdr-locale shape-badge">
            <LanguageSwitch />
            <span aria-hidden="true">·</span>
            <span>{t("currencyValue")}</span>
          </span>
          <AuthControls variant="header" />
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
      <nav
        className="catnav"
        aria-label={market("categoriesLabel")}
        onFocus={(event) => {
          const target = event.target;
          if (!(target instanceof HTMLElement) || target === event.currentTarget) return;
          target.scrollIntoView({ inline: "nearest", block: "nearest" });
        }}
      >
        <Link href="/#kategorien" aria-current={activeCategory === "all" ? "page" : undefined}>
          {market("allCategories")}
        </Link>
        {CATEGORY_ORDER.map((id) => (
          <a
            key={id}
            href={`${getBasePath()}/${locale}/suche/?kategorie=${id}`}
            aria-current={activeCategory === id ? "page" : undefined}
          >
            {market(`categories.${id}`)}
          </a>
        ))}
        <Suspense fallback={<PartsAnchor />}>
          <PartsCategoryLink />
        </Suspense>
        <span className="catnav-note">{market("categoryNote")}</span>
      </nav>
      <nav id={panelId} ref={panelRef} hidden={!open} aria-label={t("mobile")} className="mobile-panel shape-card">
        <Link href="/beispiele" onClick={() => setOpen(false)}>
          {t("samples")}
        </Link>
        <UnavailableNote label={t("wishlist")} soon={t("soon")} />
        <UnavailableNote label={t("messages")} soon={t("soon")} />
        <Link href="/konto" onClick={() => setOpen(false)}>
          {t("account")}
        </Link>
        <AuthControls variant="menu" onNavigate={() => setOpen(false)} />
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
