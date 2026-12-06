"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { CategoryId } from "@/lib/catalog";
import { trackEvent } from "@/lib/analytics/beacon";
import { conditionMeterOn } from "@/lib/condition-meter";
import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import { cardImageLabel, categoryPressed } from "@/lib/search-a11y";
import type { SearchCard } from "@/lib/search-hits";
import {
  EMPTY_SEARCH,
  activeFilters,
  applySearch,
  canonicalSearchQuery,
  countActiveFilters,
  formatSearchNumber,
  pageWindow,
  parsePayloadParam,
  parsePriceParam,
  parseSearchParams,
  serializeSearch,
  textMatches,
  withoutFilter,
  type ActiveFilter,
  type SearchResult,
  type SearchState,
  type ShippingFilter,
} from "@/lib/search-query";
import { isSampleListing } from "@/lib/indexing";
import { conditionRank, formatAmount, formatSpec, type ConditionCode } from "@/lib/sample-catalog";
import { BusinessCustomersNotice } from "./business-customers-notice";
import { SaveButton } from "./save-button";

function Cond({ code, label, title }: { code: ConditionCode; label: string; title: string }) {
  const rank = conditionRank(code);
  return (
    <span className="cond shape-badge" title={title} style={{ ["--cc" as string]: `var(--color-cond-${rank})` }}>
      <span className="cond-meter" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <i key={step} className={conditionMeterOn(rank, step) ? "on" : undefined} />
        ))}
      </span>
      {label}
    </span>
  );
}

function BoundInput({
  label,
  unit,
  value,
  describedBy,
  inputMode,
  parse,
  format,
  onCommit,
}: {
  label: string;
  unit?: string;
  value: number | null;
  describedBy?: string;
  inputMode: "numeric" | "decimal";
  parse: (value: string) => number | null;
  format?: (value: number) => string;
  onCommit: (value: number | null) => void;
}) {
  const text = value == null ? "" : format ? format(value) : String(value);
  const [draft, setDraft] = useState(text);

  function commitDraft() {
    if (draft.trim() === "") {
      onCommit(null);
      return;
    }
    const parsed = parse(draft);
    if (parsed == null) {
      setDraft(text);
      return;
    }
    setDraft(format ? format(parsed) : String(parsed));
    onCommit(parsed);
  }

  return (
    <label className="field shape-ctrl">
      <span className="ph">{label}</span>
      {unit ? <span className="sr">{unit}</span> : null}
      <input
        inputMode={inputMode}
        autoComplete="off"
        aria-describedby={describedBy}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          commitDraft();
        }}
      />
    </label>
  );
}

function Filters({
  sheet = false,
  state,
  facets,
  onCategory,
  onToggleCondition,
  onToggleMaker,
  onPrice,
  onPayload,
  onShipping,
}: {
  sheet?: boolean;
  state: SearchState;
  facets: SearchResult<SearchCard>["facets"];
  onCategory: (category: CategoryId | null) => void;
  onToggleCondition: (code: ConditionCode) => void;
  onToggleMaker: (name: string) => void;
  onPrice: (patch: { priceMin?: number | null; priceMax?: number | null }) => void;
  onPayload: (patch: { payloadMin?: number | null; payloadMax?: number | null }) => void;
  onShipping: (value: ShippingFilter | null) => void;
}) {
  const t = useTranslations("market");
  const locale = useLocale();
  const priceNoteId = useId();
  const [makerQuery, setMakerQuery] = useState("");
  const categories = ["humanoid", "industrial", "service", "home", "drone"] as const;
  const conditions = ["new", "like_new", "good_used", "used_visible_wear", "for_parts"] as const;
  const makers = facets.makers.filter((item) => makerQuery.trim() === "" || textMatches(item.name, makerQuery));

  const categoryGroup = (
    <div className="fgroup" key="category">
        <h2>{t("filterCategory")}</h2>
        <div className="ftree">
          <button type="button" className={state.category == null ? "is-on" : undefined} aria-pressed={categoryPressed(state.category ?? "all", "all")} onClick={() => onCategory(null)}>
            {t("allCategories")}
          </button>
          {categories.map((id) => (
            <button
              key={id}
              type="button"
              className={state.category === id ? "sub is-on" : "sub"}
              aria-pressed={categoryPressed(state.category ?? "all", id)}
              onClick={() => onCategory(id)}
            >
              {t(`categories.${id}`)} <span className="n">{formatSearchNumber(locale, facets.categories[id])}</span>
            </button>
          ))}
        </div>
      </div>
  );

  const makerGroup = (
    <div className="fgroup" key="makers">
        <h2>
          {t("makers")} <small>{t("example")}</small>
        </h2>
        <label className="field shape-ctrl maker-query">
          <span className="sr">{t("makerSearch")}</span>
          <input
            type="search"
            value={makerQuery}
            placeholder={t("makerSearch")}
            onChange={(event) => setMakerQuery(event.target.value)}
          />
        </label>
        {makers.length === 0 ? <p className="scale-note">{t("noMakers")}</p> : null}
        {makers.map((maker) => {
          const checked = state.makers.some((name) => name === maker.name);
          return (
            <label key={maker.name} className={checked ? "chk is-on" : "chk"}>
              <input className="sr" type="checkbox" checked={checked} onChange={() => onToggleMaker(maker.name)} />
              <span className="box" />
              {maker.name}
              <span className="n">{formatSearchNumber(locale, maker.count)}</span>
            </label>
          );
        })}
    </div>
  );

  const conditionGroup = (
    <div className="fgroup" key="condition">
      <h2>
        {t("conditionHeading")} <small>{t("selfReport")}</small>
      </h2>
      {conditions.map((code) => {
        const checked = state.conditions.includes(code);
        return (
          <label key={code} className={checked ? "chk is-on" : "chk"}>
            <input className="sr" type="checkbox" checked={checked} onChange={() => onToggleCondition(code)} />
            <span className="box" />
            <Cond
              code={code}
              label={t(`conditionShort.${code}`)}
              title={t("conditionTitle", { label: t(`conditionFull.${code}`) })}
            />
            <span className="n">{formatSearchNumber(locale, facets.conditions[code])}</span>
          </label>
        );
      })}
    </div>
  );

  const priceGroup = (
    <div className="fgroup" key="price">
      <h2>{t("price")}</h2>
      <p id={priceNoteId} className="scale-note">
        {t("priceNote")}
      </p>
      <div className="frow">
        <BoundInput
          key={`price-min-${state.priceMin ?? ""}`}
          label={t("from")}
          value={state.priceMin}
          describedBy={priceNoteId}
          inputMode="numeric"
          parse={(value) => parsePriceParam(value, locale)}
          format={(amount) => formatSearchNumber(locale, amount)}
          onCommit={(priceMin) => onPrice({ priceMin })}
        />
        <BoundInput
          key={`price-max-${state.priceMax ?? ""}`}
          label={t("to")}
          value={state.priceMax}
          describedBy={priceNoteId}
          inputMode="numeric"
          parse={(value) => parsePriceParam(value, locale)}
          format={(amount) => formatSearchNumber(locale, amount)}
          onCommit={(priceMax) => onPrice({ priceMax })}
        />
      </div>
    </div>
  );

  const shippingGroup =
    facets.shipping.length === 0 ? null : (
      <div className="fgroup" key="shipping">
        <h2>{t("shippingFilter")}</h2>
        <div className="seg">
          {facets.shipping.map((item) => (
            <button
              key={item.value}
              type="button"
              className={state.shipping === item.value ? "is-on" : undefined}
              aria-pressed={state.shipping === item.value}
              onClick={() => onShipping(state.shipping === item.value ? null : item.value)}
            >
              {t(`shipping.${item.value}`)}
            </button>
          ))}
        </div>
      </div>
    );

  const payloadGroup = (
    <div className="fgroup" key="payload">
        <h2>
          {t("payload")} <small>kg</small>
        </h2>
        <div className="frow">
          <BoundInput
            key={`payload-min-${state.payloadMin ?? ""}`}
            label={t("from")}
            unit={t("payloadUnit")}
            value={state.payloadMin}
            inputMode="decimal"
            parse={(value) => parsePayloadParam(value)}
            onCommit={(payloadMin) => onPayload({ payloadMin })}
          />
          <BoundInput
            key={`payload-max-${state.payloadMax ?? ""}`}
            label={t("to")}
            unit={t("payloadUnit")}
            value={state.payloadMax}
            inputMode="decimal"
            parse={(value) => parsePayloadParam(value)}
            onCommit={(payloadMax) => onPayload({ payloadMax })}
          />
        </div>
    </div>
  );

  const groups = sheet
    ? [categoryGroup, priceGroup, conditionGroup, shippingGroup, payloadGroup, makerGroup]
    : [categoryGroup, makerGroup, conditionGroup, priceGroup, shippingGroup, payloadGroup];

  return <div className={sheet ? undefined : "filters"}>{groups}</div>;
}

function filterKey(filter: ActiveFilter) {
  if (filter.kind === "category") return `category:${filter.id}`;
  if (filter.kind === "condition") return `condition:${filter.code}`;
  if (filter.kind === "maker") return `maker:${filter.name}`;
  if (filter.kind === "shipping") return `shipping:${filter.value}`;
  return filter.kind;
}

function chipLabel(
  filter: ActiveFilter,
  state: SearchState,
  locale: string,
  t: ReturnType<typeof useTranslations<"market">>,
) {
  if (filter.kind === "category") return t(`categories.${filter.id}`);
  if (filter.kind === "condition") return t(`conditionShort.${filter.code}`);
  if (filter.kind === "maker") return filter.name;
  if (filter.kind === "shipping") return t(`shipping.${filter.value}`);
  if (filter.kind === "price") {
    const min = state.priceMin == null ? null : formatSearchNumber(locale, state.priceMin);
    const max = state.priceMax == null ? null : formatSearchNumber(locale, state.priceMax);
    if (min && max) return t("chipPriceRange", { min, max });
    if (min) return t("chipPriceFrom", { min });
    return t("chipPriceTo", { max: max ?? "" });
  }
  const min = state.payloadMin == null ? null : formatSearchNumber(locale, state.payloadMin);
  const max = state.payloadMax == null ? null : formatSearchNumber(locale, state.payloadMax);
  if (min && max) return t("chipPayloadRange", { min, max });
  if (min) return t("chipPayloadFrom", { min });
  return t("chipPayloadTo", { max: max ?? "" });
}

export function SearchResults({ hits }: { hits: SearchCard[] }) {
  const t = useTranslations("market");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const sortId = useId();
  const sheetId = useId();
  const sheetTitleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const pendingPage = useRef<number | null>(null);
  const [sheet, setSheet] = useState(false);

  const makers = useMemo(() => [...new Set(hits.map((hit) => hit.maker))], [hits]);
  const query = params.toString();
  const state = useMemo(() => parseSearchParams(query, makers), [query, makers]);
  const result = useMemo(() => applySearch(hits, state), [hits, state]);
  const filters = activeFilters(state);
  const filterCount = countActiveFilters(state);
  const canonical = useMemo(() => canonicalSearchQuery(query, result.total, makers), [query, result.total, makers]);

  useEffect(() => {
    if (canonical === query) return;
    router.replace(canonical ? { pathname: "/suche", query: canonical } : "/suche", { scroll: false });
  }, [canonical, query, router]);

  useEffect(() => {
    const term = state.q.trim();
    if (term.length < 1 || term.length > 50 || term.includes("@")) return;
    trackEvent("search", { search_term: term, result_count: result.total });
    if (result.total === 0) trackEvent("zero_result_search", { search_term: term, result_count: 0 });
  }, [state.q, result.total]);

  function commit(next: SearchState) {
    const qs = serializeSearch(next).toString();
    if (qs === query) return;
    router.push(qs ? { pathname: "/suche", query: qs } : "/suche", { scroll: false });
  }

  function update(patch: Partial<SearchState>, keepPage = false) {
    commit({ ...state, ...patch, page: keepPage ? (patch.page ?? state.page) : 1 });
  }

  function openPage(page: number) {
    if (page === state.page) return;
    pendingPage.current = page;
    update({ page }, true);
  }

  useEffect(() => {
    if (pendingPage.current == null) return;
    const target = result.pages === 0 ? 1 : Math.min(pendingPage.current, result.pages);
    if (result.page !== target) return;
    pendingPage.current = null;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    headingRef.current?.focus({ preventScroll: true });
  }, [result.page, result.pages]);

  useEffect(() => {
    if (!sheet) return;
    const root = sheetRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      [...(root?.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea") ?? [])].filter(
        (element) => !element.hasAttribute("disabled"),
      );
    const first = focusable()[0];
    (first ?? root)?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setSheet(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const start = items[0];
      const end = items[items.length - 1];
      if (event.shiftKey && document.activeElement === start) {
        event.preventDefault();
        end?.focus();
      } else if (!event.shiftKey && document.activeElement === end) {
        event.preventDefault();
        start?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    const trigger = filterButtonRef.current;
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [sheet]);

  const filterProps = {
    state,
    facets: result.facets,
    onCategory: (category: CategoryId | null) => update({ category }),
    onToggleCondition: (code: ConditionCode) =>
      update({
        conditions: state.conditions.includes(code)
          ? state.conditions.filter((item) => item !== code)
          : [...state.conditions, code],
      }),
    onToggleMaker: (name: string) =>
      update({
        makers: state.makers.includes(name) ? state.makers.filter((item) => item !== name) : [...state.makers, name],
      }),
    onPrice: (patch: { priceMin?: number | null; priceMax?: number | null }) => update(patch),
    onPayload: (patch: { payloadMin?: number | null; payloadMax?: number | null }) => update(patch),
    onShipping: (shipping: ShippingFilter | null) => update({ shipping }),
  };

  const pages = pageWindow(result.page, result.pages);

  return (
    <div className={sheet ? "show-sheet" : undefined}>
      <nav className="crumbs" aria-label={t("breadcrumb")}>
        <Link href="/">{t("crumbHome")}</Link>
        <span aria-hidden="true">›</span>
        {state.category ? (
          <>
            <Link href="/suche">{t("crumbSearch")}</Link>
            <span aria-hidden="true">›</span>
            <b>{t(`categories.${state.category}`)}</b>
          </>
        ) : (
          <b>{t("crumbSearch")}</b>
        )}
      </nav>
      <div className="res-head">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>
            {t("resultsHeading")}
          </h1>
          <div className="cnt" role="status" aria-live="polite">
            {t("resultCount", { count: result.total })}
          </div>
        </div>
        <div className="res-tools">
          <button
            ref={filterButtonRef}
            type="button"
            className="btn btn-ghost filter-btn shape-ctrl"
            aria-expanded={sheet}
            aria-controls={sheetId}
            onClick={() => setSheet(true)}
          >
            {filterCount > 0 ? t("filterButton", { count: filterCount }) : t("filterButtonEmpty")}
          </button>
          <label className="field shape-ctrl" htmlFor={sortId}>
            <span className="ph">{t("sort")}</span>
            <select
              id={sortId}
              value={state.sort}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "relevance" || value === "price_asc" || value === "price_desc" || value === "newest") {
                  update({ sort: value });
                }
              }}
            >
              <option value="relevance">{t("sortRelevance")}</option>
              <option value="price_asc">{t("sortPriceAsc")}</option>
              <option value="price_desc">{t("sortPriceDesc")}</option>
              <option value="newest">{t("sortNewest")}</option>
            </select>
          </label>
        </div>
      </div>
      {filters.length > 0 ? (
        <div className="chips">
          {filters.map((filter) => {
            const label = chipLabel(filter, state, locale, t);
            return (
              <button
                key={filterKey(filter)}
                type="button"
                className="chip"
                onClick={() => commit(withoutFilter(state, filter))}
              >
                {label}
                <span aria-hidden="true">×</span>
                <span className="sr">{t("removeFilter", { label })}</span>
              </button>
            );
          })}
          <button type="button" className="chip clear" onClick={() => commit(EMPTY_SEARCH)}>
            {t("reset")}
          </button>
        </div>
      ) : null}
      <div className="res-layout">
        <aside aria-label={t("filters")}>
          <Filters {...filterProps} />
        </aside>
        <div>
          {result.total === 0 ? (
            <div className="panel shape-card res-empty">
              <h2>{t("emptyTitle")}</h2>
              <p>{t("emptyText")}</p>
              <button type="button" className="btn btn-ghost shape-ctrl" onClick={() => commit(EMPTY_SEARCH)}>
                {t("emptyReset")}
              </button>
            </div>
          ) : (
            <div className="grid grid--3">
              {result.items.map((hit) => (
                <article key={hit.id} className="card shape-card">
                  <Link className="card-media" href={`/angebot/${hit.id}`}>
                    <span className="sr">{cardImageLabel(hit.title, t("exampleImage"))}</span>
                    <span className="robot-art" dangerouslySetInnerHTML={{ __html: hit.svg }} />
                    <span className="ex-tag">{t("exampleImage")}</span>
                  </Link>
                  <Cond
                    code={hit.condition}
                    label={t(`conditionShort.${hit.condition}`)}
                    title={t("conditionTitle", { label: t(`conditionFull.${hit.condition}`) })}
                  />
                  <SaveButton initiallySaved={hit.saved} label={t("save")} savedLabel={t("saved")} />
                  <div className="card-body">
                    <div className="card-meta">
                      <span>{t(`categories.${hit.category}`)}</span>
                      <span className="stype">{t(`seller.${hit.sellerType}`)}</span>
                    </div>
                    {isSampleListing(hit.id) ? <span className="sample-badge">{t("sampleBadge")}</span> : null}
                    <h2 className="card-title">
                      <Link href={`/angebot/${hit.id}`}>{hit.title}</Link>
                    </h2>
                    {hit.vatMode === "plus_vat" ? (
                      <BusinessCustomersNotice locale={locale === "en" ? "en" : "de"} compact />
                    ) : null}
                    <dl className="specs">
                      {hit.specs.map((spec) => (
                        <div key={spec.key}>
                          <dt>{t(`spec.${spec.key}`)}</dt>
                          <dd>{formatSpec(spec, locale)}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="price-row">
                      <span className="price">
                        {formatAmount(locale, hit.priceMajor)}
                        <small>{hit.priceCurrency}</small>
                        {hit.vatMode === "plus_vat" ? (
                          <span className="vat-note">{PLUS_VAT_PRICE[locale === "en" ? "en" : "de"]}</span>
                        ) : null}
                      </span>
                      {hit.approxEur != null ? (
                        <span className="conv">≈ {formatAmount(locale, hit.approxEur)} €</span>
                      ) : null}
                    </div>
                    <div className="loc">
                      <span>
                        <span className="cc">{hit.country}</span>
                        {hit.city}
                      </span>
                      <span className="ship">{t(`shipping.${hit.shipping}`)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
          {pages.length > 0 ? (
            <nav className="pager" aria-label={t("pages")}>
              {pages.map((item, index) =>
                item === "gap" ? (
                  <span key={`gap-${index}`} aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={item === result.page ? "is-on" : undefined}
                    aria-current={item === result.page ? "page" : undefined}
                    aria-label={t("pageNumber", { page: item })}
                    onClick={() => openPage(item)}
                  >
                    {formatSearchNumber(locale, item)}
                  </button>
                ),
              )}
            </nav>
          ) : null}
          <p className="res-note">{t("sampleText")}</p>
        </div>
      </div>
      <div className="sheet-scrim" onClick={() => setSheet(false)} />
      <div
        id={sheetId}
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={sheetTitleId}
        tabIndex={-1}
      >
        <div className="sheet-grip" />
        <div className="sheet-head">
          <b id={sheetTitleId}>{t("filters")}</b>
          <button type="button" onClick={() => commit(EMPTY_SEARCH)}>
            {t("resetFilters")}
          </button>
        </div>
        <div className="sheet-body">
          <Filters sheet {...filterProps} />
        </div>
        <div className="sheet-foot">
          <button type="button" className="btn btn-ghost shape-ctrl" onClick={() => setSheet(false)}>
            {t("close")}
          </button>
          <button type="button" className="btn btn-primary shape-ctrl" onClick={() => setSheet(false)}>
            {t("showResults", { count: result.total })}
          </button>
        </div>
      </div>
    </div>
  );
}
