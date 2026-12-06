import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ListingGallery } from "@/components/listing-gallery";
import { TrackOnce } from "@/components/track-once";
import { OfferCard } from "@/components/offer-card";
import { illustrationMarkup } from "@/components/robot-art";
import { BusinessCustomersNotice } from "@/components/business-customers-notice";
import { PrivateSaleNotice } from "@/components/private-sale-notice";
import { SellerNotice } from "@/components/seller-notice";
import { SaveButton } from "@/components/save-button";
import { isLocale, type Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import { PublishedListing } from "@/components/published-listing";
import { conditionRank, formatAmount, formatSpec, publishedSeedListings, seedToListing, type SampleListing } from "@/lib/sample-catalog";
import { isSampleListing } from "@/lib/indexing";
import { listingMetaDescription } from "@/lib/listing-path";
import { loadPublishedListings } from "@/lib/published-listings";
import { pageMetadata } from "@/lib/site";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

export const dynamic = "force-static";

export async function generateStaticParams() {
  const published = await loadPublishedListings();
  return [
    ...publishedSeedListings().map((row) => ({ slug: row.id })),
    ...published.map((row) => ({ slug: row.slug })),
  ];
}

async function resolveListing(slug: string) {
  const row = publishedSeedListings().find((item) => item.id === slug);
  if (row) return { kind: "sample" as const, listing: seedToListing(row) };
  const published = (await loadPublishedListings()).find((item) => item.slug === slug);
  if (published) return { kind: "published" as const, listing: published };
  return undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const resolved = await resolveListing(slug);
  if (!resolved) return {};
  setRequestLocale(locale);
  if (resolved.kind === "published") {
    return pageMetadata({
      locale,
      title: resolved.listing.title,
      description: listingMetaDescription(resolved.listing.description, resolved.listing.title),
      path: resolved.listing.path,
    });
  }
  const listing = resolved.listing;
  return pageMetadata({
    locale,
    title: listing.title,
    description: locale === "de" ? listing.blurbDe ?? listing.title : listing.blurbEn ?? listing.title,
    path: `/angebot/${slug}`,
  });
}

export default async function DetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const resolved = await resolveListing(slug);
  if (!resolved) notFound();
  if (resolved.kind === "published") {
    return (
      <main id="inhalt" className="wrap" data-active-category={resolved.listing.category}>
        <PublishedListing locale={locale} listing={resolved.listing} />
      </main>
    );
  }
  const listing = resolved.listing;
  const t = await getTranslations({ locale, namespace: "market" });
  return (
    <main id="inhalt" className="wrap" data-active-category={listing.category}>
      <TrackOnce event="listing_view" />
      <div className="crumbs">
        <Link href="/">{t("crumbHome")}</Link>
        <span>›</span>
        <Link href="/suche">{t(`categories.${listing.category}`)}</Link>
        <span>›</span>
        <b>{listing.title}</b>
      </div>
      <ListingDetail locale={locale} listing={listing} />
    </main>
  );
}

const GRADES = ["new", "like_new", "good_used", "used_visible_wear", "for_parts"] as const;

export async function ListingDetail({ locale, listing }: { locale: Locale; listing: SampleListing }) {
  const t = await getTranslations({ locale, namespace: "market" });
  const blurb = locale === "de" ? listing.blurbDe : listing.blurbEn;
  const defects = locale === "de" ? listing.defectsDe : listing.defectsEn;
  const customs = locale === "de" ? listing.customsDe : listing.customsEn;
  const rank = conditionRank(listing.condition);
  const similar = publishedSeedListings()
    .filter((row) => row.categorySlug === listing.category && row.id !== listing.id)
    .slice(0, 3)
    .map(seedToListing);
  return (
    <>
      <div className="det">
        <ListingGallery
          main={[1, 2, 3, 4, 5].map((view) => illustrationMarkup(listing.art, `det-${listing.id}-${view}`))}
          thumbs={[1, 2, 3, 4, 5].map((view) => illustrationMarkup(listing.art, `thumb-${listing.id}-${view}`))}
          exampleLabel={t("exampleImage")}
          groupLabel={tx(locale, "Ansichten", "Views")}
        />
        <div className="det-info">
          {isSampleListing(listing.id) ? (
            <p role="note" data-sample-sale-banner="" className="sample-sale-banner">
              {tx(locale, "Beispielinserat – nicht kaufbar", "Sample listing – not for sale")}
            </p>
          ) : null}
          <div className="det-rest">
          <p className="overline">
            {t(`categories.${listing.category}`)} · {t("sampleLabel")}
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
            <span>{t(`seller.${listing.sellerType}`)}</span>
            {listing.sellerType === "privat" ? <PrivateSaleNotice locale={locale} /> : null}
          </div>
          <div className="price-box shape-card">
            {listing.vatMode === "plus_vat" ? <BusinessCustomersNotice locale={locale} /> : null}
            <div className="price-big">
              {formatAmount(locale, listing.priceMajor)}
              <small>{listing.priceCurrency}</small>
              {listing.vatMode === "plus_vat" ? <span className="vat-note">{PLUS_VAT_PRICE[locale]}</span> : null}
            </div>
            {listing.approxEurMajor != null ? (
              <p className="price-conv">
                {tx(locale, "Beispielumrechnung", "Sample conversion")}{" "}
                <span className="mono">{formatAmount(locale, listing.approxEurMajor)} EUR</span>
              </p>
            ) : null}
            <div className="price-actions">
              {isSampleListing(listing.id) ? (
                <button type="button" className="btn shape-ctrl" disabled aria-describedby="sample-sale-reason">
                  {tx(locale, "Noch nicht verfügbar", "Not available yet")}
                </button>
              ) : (
                <Link className="btn btn-primary shape-ctrl" href={`/anfrage/${listing.id}`}>
                  {tx(locale, "Kaufanfrage senden", "Send a purchase enquiry")}
                </Link>
              )}
              <SaveButton label={t("save")} savedLabel={t("saved")} text />
            </div>
            {isSampleListing(listing.id) ? (
              <p id="sample-sale-reason" className="price-hint">
                {tx(
                  locale,
                  "Das ist ein Beispielinserat. Du kannst hier keine Kaufanfrage senden.",
                  "This is a sample listing. You can’t send a purchase enquiry here.",
                )}
              </p>
            ) : null}
            <p className="price-hint">
              {tx(
                locale,
                "Emporobot vermittelt nur. Vertrag, Zahlung und Übergabe laufen direkt zwischen Käufer und Verkäufer.",
                "Emporobot only introduces the parties. Contract, payment and handover stay between buyer and seller.",
              )}
            </p>
          </div>
          <div className="cond-box shape-card">
            <div className="cond-box-head">
              <b>
                {tx(locale, "Zustand", "Condition")}: {t(`conditionFull.${listing.condition}`)}
              </b>
              <span className="overline">{t("selfReport")}</span>
            </div>
            <div className="cond-scale" aria-label={t("conditionTitle", { label: t(`conditionFull.${listing.condition}`) })}>
              {GRADES.map((code, index) => (
                <span key={code} className={code === listing.condition ? "is-on" : undefined} style={{ ["--cc" as string]: `var(--color-cond-${index + 1})` }}>
                  {t(`conditionShort.${code}`)}
                </span>
              ))}
            </div>
            <p>
              {tx(
                locale,
                "Mehr Punkte bedeuten einen besseren Zustand. Die Stufe ist die Selbstauskunft des Verkäufers.",
                "More dots mean a better condition. The grade is the seller’s own report.",
              )}
            </p>
          </div>
          {listing.sellerType === "haendler" && listing.traderNotice ? (
            <SellerNotice locale={locale} notice={listing.traderNotice} />
          ) : listing.sellerType === "haendler" ? (
            <section className="panel shape-card seller-notice" aria-labelledby="seller-notice-title">
              <h2 id="seller-notice-title">{tx(locale, "Anbieter", "Seller details")}</h2>
              <dl className="kv">
                <div>
                  <dt>{tx(locale, "Name", "Name")}</dt>
                  <dd>{listing.sellerName ?? tx(locale, "Händler", "Seller")}</dd>
                </div>
                <div>
                  <dt>{tx(locale, "Ort", "Place")}</dt>
                  <dd>
                    {listing.city}, {listing.country}
                  </dd>
                </div>
              </dl>
            </section>
          ) : null}
          <div className="panel shape-card seller-panel">
            <div className="seller">
              <span className="avatar shape-ctrl" aria-hidden="true">
                {(listing.sellerName ?? "??").slice(0, 2).toUpperCase()}
              </span>
              <div>
                <b>{listing.sellerName ?? tx(locale, "Verkäufer", "Seller")}</b>
                <small>
                  {t(`seller.${listing.sellerType}`)} · {listing.city}
                </small>
              </div>
            </div>
            <ul className="sig">
              <li className="off">{tx(locale, "Partner-Inspektion: noch nicht verfügbar", "Partner inspection: not available yet")}</li>
            </ul>
          </div>
        </div>
        <div className="det-cols">
          <section className="panel shape-card">
            <h2>{tx(locale, "Technische Daten", "Specifications")}</h2>
            <dl className="kv">
              {listing.specs.map((spec) => (
                <div key={spec.key}>
                  <dt>{t(`spec.${spec.key}`)}</dt>
                  <dd>{formatSpec(spec, locale)}</dd>
                </div>
              ))}
              <div>
                <dt>{tx(locale, "Verkäufer", "Seller")}</dt>
                <dd>{listing.sellerName}</dd>
              </div>
            </dl>
            {blurb ? <p className="price-hint">{blurb}</p> : null}
          </section>
          <section className="panel shape-card">
            <h2>{tx(locale, "Selbstauskunft und Versand", "Self-report and shipping")}</h2>
            <dl className="kv">
              <div>
                <dt>{tx(locale, "Standort", "Location")}</dt>
                <dd>
                  {listing.city}, {listing.country}
                </dd>
              </div>
              <div>
                <dt>{tx(locale, "Versand", "Shipping")}</dt>
                <dd>{t(`shipping.${listing.shipping}`)}</dd>
              </div>
            </dl>
            {defects ? <p className="price-hint">{defects}</p> : null}
            {customs ? <p className="price-hint">{customs}</p> : null}
          </section>
          </div>
        </div>
      </div>
      {similar.length > 0 ? (
        <section className="sec similar">
          <h2 className="sec-title">{tx(locale, "Ähnliche Angebote", "Similar offers")}</h2>
          <div className="grid grid--3">
            {similar.map((item) => (
              <OfferCard key={item.id} listing={item} locale={locale} sampleCallout={isSampleListing(item.id)} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
