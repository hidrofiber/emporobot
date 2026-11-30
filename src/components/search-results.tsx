"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { conditionMeterOn } from "@/lib/condition-meter";
import { cardImageLabel, categoryPressed } from "@/lib/search-a11y";
import { conditionRank, type ConditionCode } from "@/lib/sample-catalog";
import type { SearchHit } from "@/lib/search-hits";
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

function Filters({
  sheet = false,
  hits,
  category,
  setCategory,
  conditions,
  toggleCondition,
}: {
  sheet?: boolean;
  hits: (SearchHit & { svg: string })[];
  category: string;
  setCategory: (value: string) => void;
  conditions: string[];
  toggleCondition: (code: string) => void;
}) {
  const t = useTranslations("market");
  const categories = ["humanoid", "industrial", "service", "home", "drone"] as const;
  return (
    <div className={sheet ? undefined : "filters"} aria-label={t("filters")}>
      <div className="fgroup">
        <h3>{t("filterCategory")}</h3>
        <div className="ftree">
          <button type="button" className={category === "all" ? "is-on" : undefined} aria-pressed={categoryPressed(category, "all")} onClick={() => setCategory("all")}>
            {t("allCategories")}
          </button>
          {categories.map((id) => (
            <button
              key={id}
              type="button"
              className={category === id ? "sub is-on" : "sub"}
              aria-pressed={categoryPressed(category, id)}
              onClick={() => setCategory(id)}
            >
              {t(`categories.${id}`)} <span className="n">{hits.filter((hit) => hit.category === id).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="fgroup">
        <h3>
          {t("makers")} <small>{t("example")}</small>
        </h3>
        <div className="field shape-ctrl" style={{ marginBottom: 6 }}>
          <span className="ph">{t("makerSearch")}</span>
        </div>
        <label className="chk is-on">
          <span className="box" />
          Nordarm<span className="n">46</span>
        </label>
        <label className="chk">
          <span className="box" />
          Arca Robotics<span className="n">38</span>
        </label>
        <label className="chk">
          <span className="box" />
          Taktor<span className="n">17</span>
        </label>
        <button type="button" className="fmore">
          {t("moreMakers")}
        </button>
      </div>
      <div className="fgroup">
        <h3>
          {t("conditionHeading")} <small>{t("selfReport")}</small>
        </h3>
        {(["new", "like_new", "good_used", "used_visible_wear", "for_parts"] as const).map((code) => (
          <label key={code} className={conditions.includes(code) ? "chk is-on" : "chk"}>
            <input className="sr" type="checkbox" checked={conditions.includes(code)} onChange={() => toggleCondition(code)} />
            <span className="box" />
            <Cond
              code={code}
              label={t(`conditionShort.${code}`)}
              title={t("conditionTitle", { label: t(`conditionFull.${code}`) })}
            />
            <span className="n">{hits.filter((hit) => hit.condition === code).length}</span>
          </label>
        ))}
      </div>
      <div className="fgroup">
        <h3>{t("price")}</h3>
        <div className="frow">
          <div className="field shape-ctrl">
            <span className="ph">{t("from")}</span>
            <span className="mono">5.000</span>
          </div>
          <div className="field shape-ctrl">
            <span className="ph">{t("to")}</span>
            <span className="mono">25.000</span>
          </div>
        </div>
      </div>
      <div className="fgroup">
        <h3>{t("shippingFilter")}</h3>
        <div className="seg">
          <span className="is-on">{t("shipWorld")}</span>
          <span>{t("shipping.eu")}</span>
          <span>{t("freight")}</span>
          <span>{t("pickup")}</span>
        </div>
      </div>
      <div className="fgroup">
        <h3>
          {t("payload")} <small>kg</small>
        </h3>
        <div className="range" aria-hidden="true">
          <div className="track" />
          <div className="fill" style={{ left: "10%", right: "55%" }} />
          <span className="th" style={{ left: "10%" }} />
          <span className="th" style={{ left: "45%" }} />
        </div>
        <div className="range-vals">
          <span>5 kg</span>
          <span>20 kg</span>
        </div>
      </div>
    </div>
  );
}

export function SearchResults({
  hits,
}: {
  hits: (SearchHit & { svg: string })[];
}) {
  const t = useTranslations("market");
  const locale = useLocale();
  const de = locale === "de";
  const [sheet, setSheet] = useState(false);
  const [category, setCategory] = useState<string>("all");
  const [conditions, setConditions] = useState<string[]>([]);
  const sheetRef = useRef<HTMLDivElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);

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

  function resetFilters() {
    setCategory("all");
    setConditions([]);
  }
  const visible = hits.filter((hit) => {
    if (category !== "all" && hit.category !== category) return false;
    if (conditions.length > 0 && !conditions.includes(hit.condition)) return false;
    return true;
  });
  function toggleCondition(code: string) {
    setConditions((current) => (current.includes(code) ? current.filter((item) => item !== code) : [...current, code]));
  }

  return (
    <div className={sheet ? "show-sheet" : undefined}>
      <div className="crumbs">
        <Link href="/">{t("crumbHome")}</Link>
        <span>›</span>
        <span>{t("categories.industrial")}</span>
        <span>›</span>
        <b>{t("articulated")}</b>
      </div>
      <div className="res-head">
        <div>
          <h1>{de ? "Beispielkatalog" : "Sample catalogue"}</h1>
          <div className="cnt">
            {visible.length} {de ? "veröffentlichte Beispielangebote" : "published sample offers"}
          </div>
        </div>
        <div className="res-tools">
          <button ref={filterButtonRef} type="button" className="btn btn-ghost filter-btn shape-ctrl" onClick={() => setSheet(true)}>
            {t("filterButton")}
          </button>
          <div className="field shape-ctrl">
            <span>
              <span className="ph">{t("sort")}</span> {t("relevance")}
            </span>
          </div>
        </div>
      </div>
      <div className="chips">
        <span className="chip">
          Nordarm <i>×</i>
        </span>
        <span className="chip">
          {t("chipCondition")} <i>×</i>
        </span>
        <span className="chip">
          {t("chipPrice")} <i>×</i>
        </span>
        <span className="chip">
          {t("chipPayload")} <i>×</i>
        </span>
        <span className="chip">
          {t("chipShip")} <i>×</i>
        </span>
        <button type="button" className="chip clear" onClick={resetFilters}>
          {t("reset")}
        </button>
      </div>
      <div className="res-layout">
        <aside>
          <Filters
            hits={hits}
            category={category}
            setCategory={setCategory}
            conditions={conditions}
            toggleCondition={toggleCondition}
          />
        </aside>
        <div>
          <div className="grid grid--3">
            {visible.map((hit) => (
              <article key={hit.slug} className="card shape-card">
                <Link className="card-media" href={`/angebot/${hit.slug}`} aria-label={cardImageLabel(hit.title, t("exampleImage"))}>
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
                    <span className="stype">{de ? hit.sellerDe : hit.sellerEn}</span>
                  </div>
                  <h3 className="card-title">
                    <Link href={`/angebot/${hit.slug}`}>{hit.title}</Link>
                  </h3>
                  <dl className="specs">
                    {hit.specs.map((spec) => (
                      <div key={spec.de}>
                        <dt>{de ? spec.de : spec.en}</dt>
                        <dd>{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="price-row">
                    <span className="price">
                      {hit.price}
                      <small>{hit.currency}</small>
                    </span>
                    {hit.approx ? <span className="conv">{hit.approx}</span> : null}
                  </div>
                  <div className="loc">
                    <span>
                      <span className="cc">{hit.country}</span>
                      {hit.city}
                    </span>
                    <span className="ship">{de ? hit.shippingDe : hit.shippingEn}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="pager" aria-label={t("pages")}>
            <span className="is-on">1</span>
            <span>2</span>
            <span>3</span>
            <span>…</span>
            <span>15</span>
          </div>
          <p className="res-note">{t("sampleText")}</p>
        </div>
      </div>
      <div className="sheet-scrim" onClick={() => setSheet(false)} />
      <div ref={sheetRef} className="sheet" role="dialog" aria-modal="true" aria-label={t("filters")} tabIndex={-1}>
        <div className="sheet-grip" />
        <div className="sheet-head">
          <b id="filter-sheet-title">{t("filters")}</b>
          <button type="button" onClick={resetFilters}>
            {t("resetFilters")}
          </button>
        </div>
        <div className="sheet-body">
          <Filters
            sheet
            hits={hits}
            category={category}
            setCategory={setCategory}
            conditions={conditions}
            toggleCondition={toggleCondition}
          />
        </div>
        <div className="sheet-foot">
          <button type="button" className="btn btn-ghost shape-ctrl" onClick={() => setSheet(false)}>
            {t("close")}
          </button>
          <button type="button" className="btn btn-primary shape-ctrl" onClick={() => setSheet(false)}>
            {t("showResults")}
          </button>
        </div>
      </div>
    </div>
  );
}
