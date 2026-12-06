"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import {
  formatLivePrice,
  liveListingPath,
  sellerHeading,
  type LiveListing,
} from "@/lib/live-catalog";
import { conditionRank } from "@/lib/sample-catalog";
import { BusinessCustomersNotice } from "./business-customers-notice";

export function LiveOfferCard({ listing, locale }: { listing: LiveListing; locale: Locale }) {
  const t = useTranslations("market");
  const href = liveListingPath(listing.id, listing.title) ?? "/suche";
  const price = formatLivePrice(locale, listing, { onRequest: t("livePriceRequest"), negotiable: t("liveNegotiable") });
  const rank = conditionRank(listing.condition);
  const image = listing.images[0]?.url ?? null;
  return (
    <article className="card shape-card">
      <Link className="card-media" href={href}>
        <ListingPhoto src={image} fallback={t("liveNoImage")} />
      </Link>
      <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${rank})`, ["--cbg" as string]: `var(--color-cond-${rank}-bg)` }}>
        <span className="cond-meter" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((step) => (
            <i key={step} className={conditionMeterOn(rank, step) ? "on" : undefined} />
          ))}
        </span>
        {t(`conditionShort.${listing.condition}`)}
      </span>
      <div className="card-body">
        <div className="card-meta">
          <span>{t(`categories.${listing.category}`)}</span>
          <span className="stype">{listing.seller.accountType === "dealer" ? t("liveDealer") : t("livePrivate")}</span>
        </div>
        <h2 className="card-title">
          <Link href={href}>{listing.title}</Link>
        </h2>
        {listing.vatMode === "plus_vat" ? <BusinessCustomersNotice locale={locale} compact /> : null}
        <div className="price-row">
          <span className={listing.priceOnRequest ? "price is-request" : "price"}>{price}</span>
          {listing.vatMode === "plus_vat" ? <span className="vat-note">{PLUS_VAT_PRICE[locale]}</span> : null}
        </div>
        <div className="loc">
          <span>
            <span className="cc">{listing.country}</span>
            {listing.city}
          </span>
          <span>{sellerHeading(listing.seller)}</span>
        </div>
      </div>
    </article>
  );
}

export function ListingPhoto({ src, fallback }: { src: string | null; fallback: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="photo-fallback">{fallback}</span>;
  return (
    // Public storage URLs stay unoptimized in the static export.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" onError={() => setFailed(true)} />
  );
}