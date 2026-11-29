import { catalogueListings, type CatalogueCopy } from "@/lib/sample-view";
import { SampleDataBanner } from "./sample-data-banner";

export function SampleCatalogue({
  locale,
  copy,
  imageBase,
}: {
  locale: "de" | "en";
  copy: CatalogueCopy;
  imageBase: string;
}) {
  const listings = catalogueListings(locale, copy, imageBase);

  return (
    <div>
      <SampleDataBanner label={copy.banner} detail={copy.detail} />
      <h1 className="mb-3 font-display text-3xl font-semibold tracking-display">{copy.title}</h1>
      <p className="max-w-narrow text-ink-secondary">{copy.intro}</p>
      <ul className="mt-8 grid list-none gap-4 p-0">
        {listings.map((listing) => (
          <li
            key={listing.id}
            data-sample-listing=""
            className="grid gap-4 rounded-lg border border-line bg-bg-elevated p-4 sm:grid-cols-[10rem_1fr]"
          >
            {/* SVG-Platzhalter. Der statische Export hat keinen Bild-Server. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={listing.image}
              alt={listing.alt}
              width={640}
              height={480}
              className="h-40 w-full rounded-md bg-bg-subtle object-contain"
            />
            <div>
              <h2 className="font-display text-xl font-semibold tracking-tight">{listing.title}</h2>
              <p className="text-sm text-ink-secondary">
                {listing.category} · {listing.condition}
              </p>
              <p className="mt-2 font-display text-lg">{listing.price}</p>
              {listing.approx ? <p className="text-sm text-ink-tertiary">{listing.approx}</p> : null}
              <p className="mt-2 text-sm text-ink-secondary">
                {listing.place} · {copy.seller}: {listing.seller}
              </p>
              <p className="mt-2 text-ink-secondary">{listing.description}</p>
              {listing.defects ? <p className="mt-2 text-sm text-ink-secondary">{listing.defects}</p> : null}
              {listing.customs ? <p className="mt-2 text-sm text-ink-tertiary">{listing.customs}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
