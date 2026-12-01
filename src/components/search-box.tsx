"use client";

import { ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { buildSearchQuery } from "@/lib/search-query";
import { getBasePath } from "@/lib/site";
import { getHomeCatalog, suggestionsFor, type SampleSuggestion, type SuggestionGroupId } from "@/lib/sample-catalog";

const GROUPS: SuggestionGroupId[] = ["categories", "makers", "queries"];

function emphasize(label: string, query: string) {
  const needle = query.trim();
  if (needle.length < 2) return label;
  const index = label.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0) return label;
  return (
    <>
      {label.slice(0, index)}
      <b>{label.slice(index, index + needle.length)}</b>
      {label.slice(index + needle.length)}
    </>
  );
}

export function SearchBox({
  initialQuery = "",
  initiallyOpen = false,
  sampleSuggestions = true,
}: {
  initialQuery?: string;
  initiallyOpen?: boolean;
  sampleSuggestions?: boolean;
}) {
  const t = useTranslations("market");
  const locale = useLocale();
  const router = useRouter();
  const listId = useId();
  const rootRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(initiallyOpen);
  const [active, setActive] = useState(0);
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [categoryOpen, setCategoryOpen] = useState(false);

  const hits = useMemo(() => (sampleSuggestions ? suggestionsFor(query) : []), [query, sampleSuggestions]);
  const showSuggest = open && query.trim().length >= 2;

  useEffect(() => {
    if (!open && !categoryOpen) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target)) return;
      setOpen(false);
      setCategoryOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, categoryOpen]);

  function labelOf(item: SampleSuggestion) {
    return locale === "de" ? item.labelDe : item.labelEn;
  }

  function pathOf(item: SampleSuggestion) {
    return locale === "de" ? item.pathDe : item.pathEn;
  }

  function goToSearch(nextQuery = query) {
    setOpen(false);
    setCategoryOpen(false);
    const qs = buildSearchQuery(nextQuery, category);
    router.push(qs ? { pathname: "/suche", query: qs } : "/suche");
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setCategoryOpen(false);
      return;
    }
    if (!showSuggest) {
      if (event.key === "ArrowDown") setOpen(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => (hits.length === 0 ? 0 : (value + 1) % (hits.length + 1)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => (value - 1 + hits.length + 1) % (hits.length + 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      goToSearch();
    }
  }

  const categoryLabel = category === "all" ? t("allCategories") : t(`categories.${category}`);

  return (
    <form
      ref={rootRef}
      role="search"
      method="get"
      action={`${getBasePath()}/${locale}/suche/`}
      className={showSuggest || categoryOpen ? "search search--xl is-open" : "search search--xl"}
      onSubmit={(event) => {
        event.preventDefault();
        goToSearch();
      }}
    >
      {category !== "all" ? <input type="hidden" name="kategorie" value={category} /> : null}
      <div className="search-bar">
        <button
          type="button"
          className="search-cat"
          aria-expanded={categoryOpen}
          aria-haspopup="listbox"
          onClick={() => {
            setCategoryOpen((value) => !value);
            setOpen(false);
          }}
        >
          {categoryLabel}
          <ChevronDown aria-hidden="true" />
        </button>
        <span className="search-ico" aria-hidden="true">
          <Search />
        </span>
        <input
          ref={inputRef}
          type="search"
          name="q"
          role="combobox"
          value={query}
          aria-label={t("searchLabel")}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={showSuggest}
          placeholder={t("searchPlaceholder")}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(0);
            setCategoryOpen(false);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <button className="btn btn-primary search-go shape-ctrl" type="submit" aria-label={t("searchSubmit")}>
          <span className="lbl">{t("searchSubmit")}</span>
          <Search aria-hidden="true" />
        </button>
      </div>
      {categoryOpen ? (
        <div className="cat-menu shape-card" role="listbox" aria-label={t("allCategories")}>
          <button
            type="button"
            role="option"
            aria-selected={category === "all"}
            onClick={() => {
              setCategory("all");
              setCategoryOpen(false);
              inputRef.current?.focus();
            }}
          >
            {t("allCategories")}
          </button>
          {CATEGORY_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              role="option"
              aria-selected={category === id}
              onClick={() => {
                setCategory(id);
                setCategoryOpen(false);
                inputRef.current?.focus();
              }}
            >
              {t(`categories.${id}`)}
            </button>
          ))}
        </div>
      ) : null}
      {sampleSuggestions && showSuggest ? (
        <div className="suggest shape-card" id={listId} role="listbox" aria-label={t("suggestions")}>
          {hits.length > 0 ? (
            <div className="suggest-cols">
              {GROUPS.map((group) => {
                const items = hits.filter((item) => item.group === group);
                if (items.length === 0) return null;
                return (
                  <div className="sg-group" key={group}>
                    <p className="sg-h">{t(`suggestGroup.${group}`)}</p>
                    {items.map((item) => {
                      const index = hits.indexOf(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          className="sg-item"
                          aria-selected={active === index}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => goToSearch(labelOf(item))}
                        >
                          <span>
                            {emphasize(labelOf(item), query)}{" "}
                            {pathOf(item) ? <span className="path">{pathOf(item)}</span> : null}
                          </span>
                          {item.count != null ? <span className="n">{item.count}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="sg-h">{t("noSuggestions")}</p>
          )}
          <button type="button" className="sg-foot" onClick={() => goToSearch()}>
            <span>
              {t("allResults")} <b>{t("queryQuoted", { query: query.trim() })}</b>
            </span>
            <span className="kbd">Enter</span>
          </button>
        </div>
      ) : null}
      {sampleSuggestions ? <div className="pop">
        <span>{t("popular")}</span>
        {getHomeCatalog().popular.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setQuery(item.query);
              setOpen(true);
              setActive(0);
              inputRef.current?.focus();
            }}
          >
            {item.query}
          </button>
        ))}
      </div> : null}
    </form>
  );
}
