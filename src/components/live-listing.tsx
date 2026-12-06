"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import {
  formatLivePrice,
  listingSlugFromLocation,
  localePath,
  sellerLocation,
  type LiveListing,
} from "@/lib/live-catalog";
import { loadPublicListing } from "@/lib/live-catalog-client";
import { mapTraderNotice, type TraderNotice } from "@/lib/traders/fields";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { conditionRank } from "@/lib/sample-catalog";
import { ListingMissing } from "./catalog-empty";
import { ListingPhoto } from "./live-offer-card";
import { TrackOnce } from "./track-once";
import { PurchaseEnquiry } from "./purchase-enquiry";
import { ReportListing } from "./report-listing";
import { BusinessCustomersNotice } from "./business-customers-notice";
import { PrivateSaleNotice } from "./private-sale-notice";
import { SellerDisclosure } from "./seller-disclosure";
import { SellerNotice } from "./seller-notice";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  return () => window.removeEventListener("popstate", onStoreChange);
}

function readPlace() {
  return `${window.location.pathname}\n${window.location.search}`;
}

export function LiveListing({ locale }: { locale: Locale }) {
  const t = useTranslations("market");
  const place = useSyncExternalStore(subscribe, readPlace, () => "");
  const known = place !== "";
  const [path = "", search = ""] = place.split("\n");
  const slug = known ? listingSlugFromLocation(path, search) : null;
  const [loaded, setLoaded] = useState<{ slug: string; failed: boolean; listing: LiveListing | null } | null>(null);
  const [notice, setNotice] = useState<TraderNotice | null>(null);
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    if (!slug) return;
    let cancel = false;
    void loadPublicListing(slug).then((result) => {
      if (cancel) return;
      if (!result.ok) {
        setLoaded({ slug, failed: result.reason !== "off", listing: null });
        return;
      }
      setLoaded({ slug, failed: false, listing: result.listing });
      setNotice(null);
      if (result.listing?.seller.accountType !== "dealer") return;
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      void supabase.rpc("get_public_trader_notice", { p_listing_id: result.listing.id }).then((response) => {
        if (cancel || response.error) return;
        const row = Array.isArray(response.data) ? response.data[0] : response.data;
        setNotice(mapTraderNotice(row));
      });
    });
    return () => {
      cancel = true;
    };
  }, [slug]);

  const pending = Boolean(slug) && loaded?.slug !== slug;
  const listing = pending ? null : loaded?.listing ?? null;

  if (!known || pending) {
    return <p className="sec-sub">{t("loadingResults")}</p>;
  }
  if (loaded?.failed) {
    return (
      <ListingMissing
        title={t("liveError")}
        text={t("liveMissingText")}
        search={t("liveMissingSearch")}
        searchHref={localePath(locale, "/suche")}
      />
    );
  }
  if (!listing) {
    return (
      <ListingMissing
        title={t("liveMissingTitle")}
        text={t("liveMissingText")}
        search={t("liveMissingSearch")}
        searchHref={localePath(locale, "/suche")}
      />
    );
  }

  const price = formatLivePrice(locale, listing, { onRequest: t("livePriceRequest"), negotiable: t("liveNegotiable") });
  const rank = conditionRank(listing.condition);
  const photoIndex = listing.images.length === 0 ? 0 : Math.min(photo, listing.images.length - 1);
  const mainPhoto = listing.images[photoIndex]?.url ?? null;

  return (
    <article data-active-category={listing.category} data-live-listing={listing.id}>
      <TrackOnce event="listing_view" fields={{ path: `/${locale}/angebot/${listing.id}/` }} />
      <div className="crumbs">
        <a href={localePath(locale, "/")}>{t("crumbHome")}</a>
        <span aria-hidden="true">›</span>
        <a href={localePath(locale, `/kategorie/${listing.category}`)}>{t(`categories.${listing.category}`)}</a>
        <span aria-hidden="true">›</span>
        <b>{listing.title}</b>
      </div>
      <div className="det">
        <div className="det-gal">
          <div className="gal-main shape-card">
            <ListingPhoto key={mainPhoto ?? "empty"} src={mainPhoto} fallback={t("liveNoImage")} />
          </div>
          {listing.images.length > 1 ? (
            <div className="gal-thumbs" role="group" aria-label={locale === "de" ? "Bilder" : "Photos"}>
              {listing.images.map((image, index) => {
                const selected = index === photoIndex;
                const label =
                  locale === "de"
                    ? `Bild ${index + 1} von ${listing.images.length}`
                    : `Photo ${index + 1} of ${listing.images.length}`;
                return (
                  <button
                    key={image.url}
                    type="button"
                    className="gal-thumb shape-ctrl"
                    aria-pressed={selected}
                    aria-label={label}
                    onClick={() => setPhoto(index)}
                  >
                    <ListingPhoto src={image.url} fallback={t("liveNoImage")} />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
        <div className="det-info">
          <p className="overline">
            {t(`categories.${listing.category}`)}
            {" · "}
            {listing.offerType === "new" ? t("liveOfferNew") : t("liveOfferUsed")}
          </p>
          <h1>{listing.title}</h1>
          <div className="det-meta">
            <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${rank})` }}>
              <span className="cond-meter" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((step) => (
                  <i key={step} className={conditionMeterOn(rank, step) ? "on" : undefined} />
                ))}
              </span>
              {t(`conditionShort.${listing.condition}`)}
            </span>
            <span>
              {listing.country} {listing.city}
            </span>
          </div>
          <div className="price-box shape-card">
            {listing.vatMode === "plus_vat" ? <BusinessCustomersNotice locale={locale} /> : null}
            <div className={listing.priceOnRequest ? "price-big is-request" : "price-big"}>
              {price}
              {listing.vatMode === "plus_vat" ? <span className="vat-note">{PLUS_VAT_PRICE[locale]}</span> : null}
            </div>
            {listing.manufacturer || listing.model ? (
              <p className="price-hint">
                {[listing.manufacturer, listing.model].filter(Boolean).join(" ")}
              </p>
            ) : null}
            <PurchaseEnquiry
              locale={locale}
              listingId={listing.id}
              sellerId={listing.seller.userId}
              privateSeller={listing.seller.accountType === "private"}
            />
          </div>
          <ReportListing locale={locale} listingId={listing.id} />
          {notice ? <SellerNotice locale={locale} notice={notice} /> : null}
          <SellerDisclosure
            seller={listing.seller}
            location={sellerLocation(listing.seller, listing.city, listing.country)}
            dealerLabel={t("liveDealer")}
            privateLabel={t("livePrivate")}
            vatLabel={t("liveVat")}
            locationLabel={t("liveSellerLocation")}
            privateNotice={listing.seller.accountType === "private" ? <PrivateSaleNotice locale={locale} /> : null}
          />
        </div>
        <div className="det-cols">
          <section className="panel shape-card">
            <h2>{locale === "de" ? "Technische Daten" : "Specifications"}</h2>
            <dl className="kv">
              {listing.year != null ? (
                <div>
                  <dt>{locale === "de" ? "Jahr" : "Year"}</dt>
                  <dd>{listing.year}</dd>
                </div>
              ) : null}
              {listing.operatingHours != null ? (
                <div>
                  <dt>{t("spec.hours")}</dt>
                  <dd>{listing.operatingHours}</dd>
                </div>
              ) : null}
              {listing.payload ? (
                <div>
                  <dt>{t("spec.payload")}</dt>
                  <dd>{listing.payload}</dd>
                </div>
              ) : null}
              {listing.reachRuntime ? (
                <div>
                  <dt>{t("spec.reach")}</dt>
                  <dd>{listing.reachRuntime}</dd>
                </div>
              ) : null}
            </dl>
            {listing.description ? <p className="price-hint">{listing.description}</p> : null}
          </section>
          <section className="panel shape-card">
            <h2>{locale === "de" ? "Selbstauskunft" : "Self-report"}</h2>
            <p className="price-hint">{listing.defects || t("selfReport")}</p>
          </section>
        </div>
      </div>
    </article>
  );
}