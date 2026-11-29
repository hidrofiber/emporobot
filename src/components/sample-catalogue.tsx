"use client";

import { useMemo, useState } from "react";
import { catalogueListings, type CatalogueCopy } from "@/lib/sample-view";
import { SampleDataBanner } from "./sample-data-banner";

const CATEGORIES = ["all", "humanoid", "industrial", "service", "home", "drone"] as const;

export function SampleCatalogue({
  locale,
  copy,
  imageBase,
}: {
  locale: "de" | "en";
  copy: CatalogueCopy;
  imageBase: string;
}) {
  const listings = useMemo(() => catalogueListings(locale, copy, imageBase), [locale, copy, imageBase]);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("all");
  const [condition, setCondition] = useState<string>("all");
  const conditions = [...new Set(listings.map((listing) => listing.condition))];
  const visible = listings.filter((listing) => {
    if (category !== "all" && listing.categorySlug !== category) return false;
    if (condition !== "all" && listing.condition !== condition) return false;
    return true;
  });

  return (
    <div>
      <SampleDataBanner label={copy.banner} detail={copy.detail} />
      <div className="res-head">
        <div>
          <h1 className="form-title">{copy.title}</h1>
          <p className="sec-sub">{copy.intro}</p>
        </div>
      </div>
      <div className="chips" role="group" aria-label={locale === "de" ? "Kategorie" : "Category"}>
        {CATEGORIES.map((id) => (
          <button key={id} type="button" className={category === id ? "chip" : "chip"} aria-pressed={category === id} onClick={() => setCategory(id)}>
            {id === "all" ? (locale === "de" ? "Alle" : "All") : id}
          </button>
        ))}
      </div>
      <div className="seg" role="group" aria-label={locale === "de" ? "Zustand" : "Condition"}>
        <button type="button" className={condition === "all" ? "is-on" : undefined} onClick={() => setCondition("all")}>
          {locale === "de" ? "Alle Zustände" : "All conditions"}
        </button>
        {conditions.map((item) => (
          <button key={item} type="button" className={condition === item ? "is-on" : undefined} onClick={() => setCondition(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="grid bento" style={{ marginTop: "var(--space-6)" }}>
        {visible.map((listing) => (
          <article key={listing.id} data-sample-listing="" className="card shape-card">
            <a className="card-media" href={`${listing.id}/`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={listing.image} alt={listing.alt} width={640} height={480} />
              <span className="ex-tag">{locale === "de" ? "Beispielbild" : "Sample image"}</span>
            </a>
            <div className="card-body">
              <div className="card-meta">
                <span>{listing.category}</span>
                <span className="stype">{listing.condition}</span>
              </div>
              <h2 className="card-title">
                <a href={`${listing.id}/`}>{listing.title}</a>
              </h2>
              <p className="sec-sub">{listing.description}</p>
              <div className="price-row">
                <span className="price">{listing.price}</span>
              </div>
              {listing.approx ? <p className="conv">{listing.approx}</p> : null}
              <div className="loc">
                <span>{listing.place}</span>
                <span className="ship">
                  {copy.seller}: {listing.seller}
                </span>
              </div>
              {listing.defects ? <p className="parts-note">{listing.defects}</p> : null}
              {listing.customs ? <p className="conv">{listing.customs}</p> : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
