"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { COUNTRIES } from "@/lib/listings/form";
import {
  applyLiveQuery,
  localePath,
  parseLiveQuery,
  type LiveListing,
} from "@/lib/live-catalog";
import { loadPublicCatalog } from "@/lib/live-catalog-client";
import { CONDITION_ORDER } from "@/lib/sample-catalog";
import { CatalogEmpty } from "./catalog-empty";
import { LiveOfferCard } from "./live-offer-card";

export function LiveBrowser({ locale, category }: { locale: Locale; category: CategoryId | null }) {
  const t = useTranslations("market");
  const params = useSearchParams();
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [listings, setListings] = useState<LiveListing[]>([]);
  const query = parseLiveQuery(new URLSearchParams(params.toString()), category);

  useEffect(() => {
    let cancel = false;
    void loadPublicCatalog().then((result) => {
      if (cancel) return;
      if (!result.ok) {
        setState("error");
        return;
      }
      setListings(result.listings);
      setState("ready");
    });
    return () => {
      cancel = true;
    };
  }, []);

  const action = category ? localePath(locale, `/kategorie/${category}`) : localePath(locale, "/suche");
  const hits = applyLiveQuery(listings, query);
  const emptyCatalog = state === "ready" && listings.length === 0;

  return (
    <div data-live-browser={category ?? "search"}>
      <div className="crumbs">
        <a href={localePath(locale, "/")}>{t("crumbHome")}</a>
        <span aria-hidden="true">›</span>
        <b>{category ? t(`categories.${category}`) : t("searchTitle")}</b>
      </div>
      <div className="sec-head">
        <div>
          <h1 className="sec-title">{category ? t(`categories.${category}`) : t("resultsHeading")}</h1>
          {state === "ready" ? <p className="sec-sub">{t("liveCount", { count: hits.length })}</p> : null}
        </div>
      </div>
      {state === "loading" ? <p className="sec-sub">{t("loadingResults")}</p> : null}
      {state === "error" ? (
        <CatalogEmpty
          title={t("liveError")}
          text={t("liveMissingText")}
          cta={t("liveEmptyCta")}
          ctaHref={localePath(locale, "/inserat")}
          examples={t("liveEmptyExamples")}
          examplesHref={localePath(locale, "/beispiele")}
        />
      ) : null}
      {emptyCatalog ? (
        <CatalogEmpty
          title={t("liveEmptyTitle")}
          text={t("liveEmptyText")}
          cta={t("liveEmptyCta")}
          ctaHref={localePath(locale, "/inserat")}
          examples={t("liveEmptyExamples")}
          examplesHref={localePath(locale, "/beispiele")}
        />
      ) : null}
      {state === "ready" && listings.length > 0 ? (
        <>
          <form className="live-filters" method="get" action={action}>
            <label>
              {t("searchLabel")}
              <input className="shape-ctrl" type="search" name="q" defaultValue={query.q} />
            </label>
            {category ? null : (
              <label>
                {t("filterCategory")}
                <select className="shape-ctrl" name="kategorie" defaultValue={query.category ?? ""}>
                  <option value="">{t("allCategories")}</option>
                  {CATEGORY_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {t(`categories.${id}`)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {t("conditionHeading")}
              <select className="shape-ctrl" name="zustand" defaultValue={query.conditions[0] ?? ""}>
                <option value="">{t("liveAllConditions")}</option>
                {CONDITION_ORDER.map((code) => (
                  <option key={code} value={code}>
                    {t(`conditionShort.${code}`)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("liveOfferType")}
              <select className="shape-ctrl" name="angebot" defaultValue={query.offerType ?? ""}>
                <option value="">{t("liveAllOffers")}</option>
                <option value="new">{t("liveOfferNew")}</option>
                <option value="used">{t("liveOfferUsed")}</option>
              </select>
            </label>
            <label>
              {t("liveAllCountries")}
              <select className="shape-ctrl" name="land" defaultValue={query.country ?? ""}>
                <option value="">{t("liveAllCountries")}</option>
                {COUNTRIES.map(([code, de, en]) => (
                  <option key={code} value={code}>
                    {locale === "de" ? de : en}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("from")}
              <input className="shape-ctrl" name="preis_min" inputMode="decimal" defaultValue={query.priceMin ?? ""} />
            </label>
            <label>
              {t("to")}
              <input className="shape-ctrl" name="preis_max" inputMode="decimal" defaultValue={query.priceMax ?? ""} />
            </label>
            <label>
              {t("liveAllSellers")}
              <select className="shape-ctrl" name="anbieter" defaultValue={query.seller ?? ""}>
                <option value="">{t("liveAllSellers")}</option>
                <option value="private">{t("livePrivate")}</option>
                <option value="dealer">{t("liveDealer")}</option>
              </select>
            </label>
            <label>
              {t("sort")}
              <select className="shape-ctrl" name="sort" defaultValue={query.sort}>
                <option value="newest">{t("sortNewest")}</option>
                <option value="price_asc">{t("sortPriceAsc")}</option>
                <option value="price_desc">{t("sortPriceDesc")}</option>
              </select>
            </label>
            <div className="catalog-empty-actions">
              <button className="btn btn-primary shape-ctrl" type="submit">
                {t("liveApply")}
              </button>
              <a className="sec-link" href={action}>
                {t("liveReset")}
              </a>
            </div>
          </form>
          {hits.length === 0 ? (
            <p className="sec-sub">{t("emptyTitle")}</p>
          ) : (
            <div className="grid">
              {hits.map((item) => (
                <LiveOfferCard key={item.id} listing={item} locale={locale} />
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}