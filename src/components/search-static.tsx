import { PLUS_VAT_PRICE } from "@/lib/consumer-notices";
import { isSampleListing } from "@/lib/indexing";
import { conditionMeterOn } from "@/lib/condition-meter";
import type { SearchCard } from "@/lib/search-hits";
import { cardImageLabel } from "@/lib/search-a11y";
import { conditionRank, formatAmount, type ConditionCode } from "@/lib/sample-catalog";
import { BusinessCustomersNotice } from "./business-customers-notice";

export function SearchStaticList({
  hits,
  locale,
  basePath,
  labels,
}: {
  hits: SearchCard[];
  locale: "de" | "en";
  basePath: string;
  labels: {
    heading: string;
    count: string;
    note: string;
    home: string;
    breadcrumb: string;
    exampleImage: string;
    sampleBadge: string;
    condition: Record<ConditionCode, string>;
  };
}) {
  const root = `${basePath}/${locale}`;
  return (
    <div data-search-static="">
      <nav className="crumbs" aria-label={labels.breadcrumb}>
        <a href={`${root}/`}>{labels.home}</a>
        <span aria-hidden="true">›</span>
        <b>{labels.heading}</b>
      </nav>
      <div className="res-head">
        <div>
          <h1>{labels.heading}</h1>
          <p className="cnt">{labels.count}</p>
        </div>
      </div>
      <p className="scale-note">{labels.note}</p>
      <div className="grid grid--3">
        {hits.map((hit) => {
          const rank = conditionRank(hit.condition);
          const href = `${root}/angebot/${hit.id}/`;
          return (
            <article key={hit.id} className="card shape-card">
              <a className="card-media" href={href}>
                <span className="sr">{cardImageLabel(hit.title, labels.exampleImage)}</span>
                <span className="robot-art" dangerouslySetInnerHTML={{ __html: hit.svg }} />
                <span className="ex-tag">{labels.exampleImage}</span>
              </a>
              <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${rank})` }}>
                <span className="cond-meter" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((step) => (
                    <i key={step} className={conditionMeterOn(rank, step) ? "on" : undefined} />
                  ))}
                </span>
                {labels.condition[hit.condition]}
              </span>
              <div className="card-body">
                {isSampleListing(hit.id) ? <span className="sample-badge">{labels.sampleBadge}</span> : null}
                <h2 className="card-title">
                  <a href={href}>{hit.title}</a>
                </h2>
                {hit.vatMode === "plus_vat" ? <BusinessCustomersNotice locale={locale} compact /> : null}
                <div className="price-row">
                  <span className="price">
                    {formatAmount(locale, hit.priceMajor)}
                    <small>{hit.priceCurrency}</small>
                    {hit.vatMode === "plus_vat" ? <span className="vat-note">{PLUS_VAT_PRICE[locale]}</span> : null}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
