import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { isSampleListing } from "@/lib/indexing";
import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import { cardImageLabel } from "@/lib/search-a11y";
import {
  conditionRank,
  formatAmount,
  formatSpec,
  type SampleListing,
} from "@/lib/sample-catalog";
import { BusinessCustomersNotice } from "./business-customers-notice";
import { RobotArt } from "./robot-art";
import { SaveButton } from "./save-button";

function ConditionBadge({
  listing,
  label,
  title,
}: {
  listing: SampleListing;
  label: string;
  title: string;
}) {
  const rank = conditionRank(listing.condition);
  return (
    <span
      className="cond shape-badge"
      style={{ ["--cc" as string]: `var(--color-cond-${rank})`, ["--cbg" as string]: `var(--color-cond-${rank}-bg)` }}
      title={title}
    >
      <span className="cond-meter" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <i key={step} className={conditionMeterOn(rank, step) ? "on" : undefined} />
        ))}
      </span>
      {label}
    </span>
  );
}

export async function OfferCard({
  listing,
  locale,
  emphasized = false,
  sampleCallout = false,
}: {
  listing: SampleListing;
  locale: Locale;
  emphasized?: boolean;
  sampleCallout?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "market" });
  const full = t(`conditionFull.${listing.condition}`);
  const price = formatAmount(locale, listing.priceMajor);
  const showSample = sampleCallout || isSampleListing(listing.id);

  return (
    <article
      className={["card shape-card", listing.forParts ? "is-parts" : "", emphasized ? "is-hover" : ""].filter(Boolean).join(" ")}
      id={`angebot-${listing.id}`}
    >
      <Link className="card-media" href={`/angebot/${listing.id}`}>
        <span className="sr">
          {cardImageLabel(listing.title, t("exampleImage"), listing.highlight ? t("highlight") : null)}
        </span>
        <RobotArt art={listing.art} idPrefix={listing.id} fit={listing.highlight ? "meet" : "slice"} />
        <span className="ex-tag">{t("exampleImage")}</span>
        {listing.highlight && !showSample ? <span className="hl-tag">{t("highlight")}</span> : null}
      </Link>
      <div className="card-flags">
        {showSample ? <span className="sample-badge">{t("sampleBadge")}</span> : null}
        <ConditionBadge listing={listing} label={t(`conditionShort.${listing.condition}`)} title={t("conditionTitle", { label: full })} />
      </div>
      <SaveButton initiallySaved={listing.saved} label={t("save")} savedLabel={t("saved")} />
      <div className="card-body">
        <div className="card-meta">
          <span>{t(`categories.${listing.category}`)}</span>
          <span className="stype">{t(`seller.${listing.sellerType}`)}</span>
        </div>
        <h3 className="card-title">
          <Link href={`/angebot/${listing.id}`}>{listing.title}</Link>
        </h3>
        {listing.specs.length > 0 ? (
          <dl className="specs">
            {listing.specs.map((spec) => (
              <div key={spec.key}>
                <dt>{t(`spec.${spec.key}`)}</dt>
                <dd>{formatSpec(spec, locale)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {listing.forParts ? <span className="parts-note">{t("partsNote")}</span> : null}
        {listing.vatMode === "plus_vat" ? <BusinessCustomersNotice locale={locale} compact /> : null}
        <div className="price-row">
          <span className="price">
            {price}
            <small>{listing.priceCurrency}</small>
          </span>
          {listing.vatMode === "plus_vat" ? <span className="vat-note">{PLUS_VAT_PRICE[locale]}</span> : null}
          {listing.approxEurMajor != null ? (
            <span className="conv">≈ {formatAmount(locale, listing.approxEurMajor)} €</span>
          ) : null}
        </div>
        <div className="loc">
          <span>
            <span className="cc">{listing.country}</span>
            {listing.city}
          </span>
          <span className="ship">{t(`shipping.${listing.shipping}`)}</span>
        </div>
      </div>
    </article>
  );
}

export async function FreshCard({ listing, locale }: { listing: SampleListing; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "market" });
  const full = t(`conditionFull.${listing.condition}`);
  const place = `${listing.country} · ${listing.city}`;
  const approx =
    listing.approxEurMajor != null ? ` · ≈ ${formatAmount(locale, listing.approxEurMajor)} €` : "";

  return (
    <Link className="fcard shape-card" href={`/angebot/${listing.id}`}>
      <div className="fimg">
        <RobotArt art={listing.art} idPrefix={`fresh-${listing.id}`} />
      </div>
      <div className="ftxt">
        {isSampleListing(listing.id) ? <span className="sample-badge">{t("sampleBadge")}</span> : null}
        <span className="ago">
          {listing.minutesAgo != null ? t("minutesAgo", { count: listing.minutesAgo }) : listing.sellerName}
        </span>
        <h3>{listing.title}</h3>
        <ConditionBadge
          listing={listing}
          label={t(`conditionShort.${listing.condition}`)}
          title={t("conditionTitle", { label: full })}
        />
        {listing.vatMode === "plus_vat" ? <BusinessCustomersNotice locale={locale} compact /> : null}
        <span className="price">
          {formatAmount(locale, listing.priceMajor)}
          <small>{listing.priceCurrency}</small>
          {listing.vatMode === "plus_vat" ? <span className="vat-note">{PLUS_VAT_PRICE[locale]}</span> : null}
        </span>
        <span className="conv">
          {place}
          {approx}
        </span>
      </div>
    </Link>
  );
}
