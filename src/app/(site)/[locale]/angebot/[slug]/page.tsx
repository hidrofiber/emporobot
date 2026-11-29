import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { RobotArt } from "@/components/robot-art";
import { SaveButton } from "@/components/save-button";
import { isLocale, type Locale } from "@/i18n/routing";
import { formatAmount, publishedSeedListings, seedToListing, type SampleListing } from "@/lib/sample-catalog";
import { pageMetadata } from "@/lib/site";
import { getBasePath } from "@/lib/site";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

export function generateStaticParams() {
  return publishedSeedListings().map((row) => ({ slug: row.id }));
}

function findListing(slug: string) {
  const row = publishedSeedListings().find((item) => item.id === slug);
  return row ? seedToListing(row) : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const listing = findListing(slug);
  if (!listing) return {};
  setRequestLocale(locale);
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
  const listing = findListing(slug);
  if (!listing) notFound();
  const t = await getTranslations({ locale, namespace: "market" });
  return (
    <main id="inhalt" className="wrap">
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

export async function ListingDetail({ locale, listing }: { locale: Locale; listing: SampleListing }) {
  const t = await getTranslations({ locale, namespace: "market" });
  const blurb = locale === "de" ? listing.blurbDe : listing.blurbEn;
  const defects = locale === "de" ? listing.defectsDe : listing.defectsEn;
  const customs = locale === "de" ? listing.customsDe : listing.customsEn;
  const image = listing.image ? `${getBasePath()}/${listing.image}` : "";

  return (
    <div className="det">
      <div className="det-gal">
        <div className="gal-main shape-card">
          {image ? (
            // Seed placeholder. The static export has no image server.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" width={640} height={480} />
          ) : (
            <RobotArt art={listing.art} idPrefix={`det-${listing.id}`} />
          )}
          <span className="gal-count">{t("exampleImage")}</span>
        </div>
      </div>
      <div className="det-info">
        <p className="overline">
          {t(`categories.${listing.category}`)} · {t("sampleLabel")}
        </p>
        <h1>{listing.title}</h1>
        <div className="det-meta">
          <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${["new", "like_new", "good_used", "used_visible_wear", "for_parts"].indexOf(listing.condition) + 1})` }}>
            {t(`conditionShort.${listing.condition}`)}
          </span>
          <span>
            {listing.country} {listing.city}
          </span>
          <span>{t(`seller.${listing.sellerType}`)}</span>
        </div>
        <div className="price-box shape-card">
          <div className="price-big">
            {formatAmount(locale, listing.priceMajor)}
            <small>{listing.priceCurrency}</small>
          </div>
          {listing.approxEurMajor != null ? (
            <p className="price-conv">
              {tx(locale, "Beispielumrechnung", "Sample conversion")}{" "}
              <span className="mono">{formatAmount(locale, listing.approxEurMajor)} EUR</span>
            </p>
          ) : null}
          <div className="price-actions">
            <Link className="btn btn-primary shape-ctrl" href={`/anfrage/${listing.id}`}>
              {tx(locale, "Kaufanfrage senden", "Send a purchase enquiry")}
            </Link>
            <SaveButton label={t("save")} savedLabel={t("saved")} />
          </div>
          <p className="price-hint">{blurb}</p>
        </div>
        {defects ? (
          <div className="cond-box">
            <span className="overline">{tx(locale, "Selbstauskunft", "Self-reported")}</span>
            <p>{defects}</p>
          </div>
        ) : null}
      </div>
      <div className="det-cols">
        <section className="panel shape-card">
          <h2>{tx(locale, "Technische Daten", "Specifications")}</h2>
          <dl className="kv">
            {listing.specs.map((spec) => (
              <span key={spec.key} style={{ display: "contents" }}>
                <dt>{t(`spec.${spec.key}`)}</dt>
                <dd>{spec.kind === "text" ? spec.text : `${formatAmount(locale, spec.amount, spec.digits ?? 0)} ${spec.unit}`}</dd>
              </span>
            ))}
            <dt>{tx(locale, "Verkäufer", "Seller")}</dt>
            <dd>{listing.sellerName}</dd>
          </dl>
        </section>
        <section className="panel shape-card">
          <h2>{tx(locale, "Standort und Versand", "Location and shipping")}</h2>
          <dl className="kv">
            <dt>{tx(locale, "Standort", "Location")}</dt>
            <dd>
              {listing.city}, {listing.country}
            </dd>
            <dt>{tx(locale, "Versand", "Shipping")}</dt>
            <dd>{t(`shipping.${listing.shipping}`)}</dd>
          </dl>
          {customs ? <p className="price-hint">{customs}</p> : null}
        </section>
      </div>
    </div>
  );
}
