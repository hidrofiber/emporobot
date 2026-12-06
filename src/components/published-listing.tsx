import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BusinessCustomersNotice } from "@/components/business-customers-notice";
import { PrivateSaleNotice } from "@/components/private-sale-notice";
import { PurchaseEnquiry } from "@/components/purchase-enquiry";
import { ReportListing } from "@/components/report-listing";
import { SellerDisclosure } from "@/components/seller-disclosure";
import { TraderNoticeLoader } from "@/components/trader-notice-loader";
import { TrackOnce } from "@/components/track-once";
import type { Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import { formatLivePrice, sellerLocation, type LiveListing } from "@/lib/live-catalog";
import { conditionRank } from "@/lib/sample-catalog";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

/** Sichtbares HTML eines echten Inserats. Kein Beispielbild und kein Beispiel-Badge. */
export async function PublishedListing({ locale, listing }: { locale: Locale; listing: LiveListing & { slug: string } }) {
  const t = await getTranslations({ locale, namespace: "market" });
  const price = formatLivePrice(locale, listing, { onRequest: t("livePriceRequest"), negotiable: t("liveNegotiable") });
  const rank = conditionRank(listing.condition);
  const cover = listing.images[0]?.url ?? null;
  const location = sellerLocation(listing.seller, listing.city, listing.country);
  return (
    <>
      <TrackOnce event="listing_view" fields={{ path: `/${locale}/angebot/${listing.slug}/` }} />
      <div className="crumbs">
        <Link href="/">{t("crumbHome")}</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/kategorie/${listing.category}`}>{t(`categories.${listing.category}`)}</Link>
        <span aria-hidden="true">›</span>
        <b>{listing.title}</b>
      </div>
      <article className="det" data-published-listing={listing.id}>
        <div className="det-gal">
          <div className="gal-main shape-card">
            {cover ? (
              // Öffentliche Storage-URL, kein externes CDN.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt={listing.title} />
            ) : (
              <span className="photo-fallback">{t("liveNoImage")}</span>
            )}
          </div>
          {listing.images.length > 1 ? (
            <div className="gal-thumbs" role="group" aria-label={tx(locale, "Bilder", "Photos")}>
              {listing.images.slice(1).map((image, index) => (
                <div key={image.url} className="gal-thumb shape-ctrl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={tx(locale, `Weiteres Bild ${index + 2}`, `Another photo ${index + 2}`)} />
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div className="det-info">
          <div className="det-rest">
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
                <p className="price-hint">{[listing.manufacturer, listing.model].filter(Boolean).join(" ")}</p>
              ) : null}
              <PurchaseEnquiry
                locale={locale}
                listingId={listing.id}
                sellerId={listing.seller.userId}
                privateSeller={listing.seller.accountType === "private"}
              />
            </div>
            <ReportListing locale={locale} listingId={listing.id} />
            <TraderNoticeLoader locale={locale} listingId={listing.id} dealer={listing.seller.accountType === "dealer"} />
            <SellerDisclosure
              seller={listing.seller}
              location={location}
              dealerLabel={t("liveDealer")}
              privateLabel={t("livePrivate")}
              vatLabel={t("liveVat")}
              locationLabel={t("liveSellerLocation")}
              privateNotice={listing.seller.accountType === "private" ? <PrivateSaleNotice locale={locale} /> : null}
            />
          </div>
        </div>
        <div className="det-cols">
          <section className="panel shape-card">
            <h2>{tx(locale, "Technische Daten", "Specifications")}</h2>
            <dl className="kv">
              {listing.year != null ? (
                <div>
                  <dt>{tx(locale, "Jahr", "Year")}</dt>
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
            {listing.description ? <p>{listing.description}</p> : null}
          </section>
          <section className="panel shape-card">
            <h2>{tx(locale, "Selbstauskunft", "Self-report")}</h2>
            <p>{listing.defects || t("selfReport")}</p>
          </section>
        </div>
      </article>
    </>
  );
}
