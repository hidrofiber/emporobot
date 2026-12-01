export function CatalogEmpty({
  title,
  text,
  cta,
  ctaHref,
  examples,
  examplesHref,
}: {
  title: string;
  text: string;
  cta: string;
  ctaHref: string;
  examples: string;
  examplesHref: string;
}) {
  return (
    <section className="catalog-empty shape-card" data-catalog-empty="">
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="catalog-empty-actions">
        <a className="btn btn-primary shape-ctrl" href={ctaHref}>
          {cta}
        </a>
        <a className="sec-link" href={examplesHref}>
          {examples}
        </a>
      </div>
    </section>
  );
}

export function ListingMissing({
  title,
  text,
  search,
  searchHref,
}: {
  title: string;
  text: string;
  search: string;
  searchHref: string;
}) {
  return (
    <section className="catalog-empty shape-card" data-listing-missing="">
      <h1>{title}</h1>
      <p>{text}</p>
      <a className="btn btn-primary shape-ctrl" href={searchHref}>
        {search}
      </a>
    </section>
  );
}