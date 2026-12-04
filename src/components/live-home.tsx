"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { categoryCounts, type LiveListing } from "@/lib/live-catalog";
import { loadPublicCatalog } from "@/lib/live-catalog-client";
import { formatAmount } from "@/lib/sample-catalog";
import { SearchBox } from "./search-box";
import { LiveOfferCard } from "./live-offer-card";
import { WaitlistForm } from "./waitlist-form";

const ART: Record<CategoryId, string> = {
  humanoid: "humanoid",
  industrial: "arm",
  service: "service",
  home: "household",
  drone: "drone",
};

const CTA_STEPS = ["category", "basics", "condition", "price", "preview"] as const;

export function LiveHome({ locale, prelaunch }: { locale: Locale; prelaunch: ReactNode }) {
  const t = useTranslations("market");
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [listings, setListings] = useState<LiveListing[]>([]);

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

  const counts = categoryCounts(listings);
  const newest = [...listings].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const showLive = state === "ready" && listings.length > 0;
  const ctaLabel = showLive ? t("ctaTitle") : t("liveEmptyCta");

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <span className="hero-top">
            <i />
            {t("kicker")}
          </span>
          <h1>
            {t("title")}
            <br />
            <span>{t("titleMuted")}</span>
          </h1>
          <p className="hero-sub">{t("lead")}</p>
          <SearchBox sampleSuggestions={false} />
        </div>
      </section>
      <div className="wrap">
        <section className="section" id="angebote" tabIndex={-1}>
          {showLive ? (
            <>
              <div className="sec-head">
                <div>
                  <h2 className="sec-title">{t("recommendedTitle")}</h2>
                  <p className="sec-sub">{t("liveCount", { count: listings.length })}</p>
                </div>
                <Link className="sec-link" href="/suche">
                  {t("seeAll")}
                </Link>
              </div>
              <div className="grid bento">
                {newest.slice(0, 8).map((listing) => (
                  <LiveOfferCard key={listing.id} listing={listing} locale={locale} />
                ))}
              </div>
            </>
          ) : (
            <>
              {state === "error" ? <p className="sec-sub">{t("liveError")}</p> : null}
              {prelaunch}
            </>
          )}
        </section>
        <section className="section" id="inserieren">
          <div className="cta shape-card">
            <div>
              <span className="overline">{t("ctaKicker")}</span>
              <h2>{ctaLabel}</h2>
              <p>{t("ctaText")}</p>
              <div className="cta-steps">
                {CTA_STEPS.map((step, index) => (
                  <span key={step}>
                    {index + 1} {t(`ctaSteps.${step}`)}
                  </span>
                ))}
              </div>
            </div>
            <div className="cta-actions">
              <Link className="btn btn-primary btn-lg shape-ctrl" href="/inserat">
                {ctaLabel}
              </Link>
              <small>{t("ctaTime")}</small>
            </div>
          </div>
        </section>
      </div>
      <WaitlistForm />
      <div className="wrap">
        <section className="section" id="kategorien" style={{ paddingTop: "var(--space-8)" }}>
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t("categoriesTitle")}</h2>
              <p className="sec-sub">{t("categoryNote")}</p>
            </div>
            <Link className="sec-link" href="/suche">
              {t("allCategories")}
            </Link>
          </div>
          <div className="cats">
            {CATEGORY_ORDER.map((id) => {
              const count = counts[id];
              return (
                <Link className="cat" href={`/kategorie/${id}`} key={id}>
                  <div className="cat-img" data-art={ART[id]} />
                  <div className="cat-txt">
                    <b>{t(`categories.${id}`)}</b>
                    {count > 0 ? <span>{formatAmount(locale, count)}</span> : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="section" id="vertrauen">
          <div className="trust">
            {(["free", "grades", "direct", "world"] as const).map((id, index) => (
              <article key={id} className="shape-card">
                <span className="k">{String(index + 1).padStart(2, "0")}</span>
                <h3>{t(`usp.${id}.title`)}</h3>
                <p>{t(`usp.${id}.text`)}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
