"use client";

import { useState } from "react";
import { cardImageLabel } from "@/lib/search-a11y";
import { conditionMeterOn } from "@/lib/condition-meter";
import { conditionRank, type ConditionCode } from "@/lib/sample-catalog";
import type { SampleCard } from "@/lib/sample-cards";
import type { CatalogueCopy } from "@/lib/sample-view";
import { SampleDataBanner } from "./sample-data-banner";
import { SaveButton } from "./save-button";

const CATEGORIES = ["all", "humanoid", "industrial", "service", "home", "drone"] as const;
const CONDITIONS = ["all", "new", "like_new", "good_used", "used_visible_wear", "for_parts"] as const;

export function SampleCatalogue({
  locale,
  copy,
  cards,
}: {
  locale: "de" | "en";
  copy: CatalogueCopy;
  cards: SampleCard[];
}) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("all");
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]>("all");
  const labels = Object.fromEntries(cards.map((card) => [card.categorySlug, card.category]));
  const conditionLabels = Object.fromEntries(cards.map((card) => [card.condition, card.conditionLabel]));
  const visible = cards.filter((card) => {
    if (category !== "all" && card.categorySlug !== category) return false;
    if (condition !== "all" && card.condition !== condition) return false;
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
          <button
            key={id}
            type="button"
            className="chip"
            aria-pressed={category === id}
            onClick={() => setCategory(id)}
          >
            {id === "all" ? (locale === "de" ? "Alle" : "All") : labels[id]}
          </button>
        ))}
      </div>
      <div className="seg" role="group" aria-label={locale === "de" ? "Zustand" : "Condition"}>
        {CONDITIONS.map((code) => (
          <button key={code} type="button" className={condition === code ? "is-on" : undefined} onClick={() => setCondition(code)}>
            {code === "all" ? (locale === "de" ? "Alle Zustände" : "All conditions") : conditionLabels[code]}
          </button>
        ))}
      </div>
      <div className="grid bento" style={{ marginTop: "var(--space-6)" }}>
        {visible.map((card) => (
          <article key={card.id} data-sample-listing="" className="card shape-card">
            <a className="card-media" href={`${card.id}/`}>
              <span className="sr">
                {cardImageLabel(
                  card.title,
                  locale === "de" ? "Beispielbild" : "Sample image",
                  card.highlight ? "Highlight" : null,
                )}
              </span>
              <span className="robot-art" dangerouslySetInnerHTML={{ __html: card.svg }} />
              <span className="ex-tag">{locale === "de" ? "Beispielbild" : "Sample image"}</span>
              {card.highlight ? <span className="hl-tag">Highlight</span> : null}
            </a>
            <ConditionBadge code={card.condition} label={card.conditionLabel} />
            <SaveButton
              label={locale === "de" ? "Merken" : "Save"}
              savedLabel={locale === "de" ? "Gemerkt" : "Saved"}
            />
            <div className="card-body">
              <div className="card-meta">
                <span>{card.category}</span>
                <span className="stype">{card.seller}</span>
              </div>
              <h2 className="card-title">
                <a href={`${card.id}/`}>{card.title}</a>
              </h2>
              {card.specs.length > 0 ? (
                <dl className="specs">
                  {card.specs.map((spec) => (
                    <div key={spec.key}>
                      <dt>{spec.label}</dt>
                      <dd>{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              <div className="price-row">
                <span className="price">
                  {card.price}
                  <small>{card.currency}</small>
                </span>
                {card.approx ? <span className="conv">{card.approx}</span> : null}
              </div>
              <div className="loc">
                <span>
                  <span className="cc">{card.country}</span>
                  {card.city}
                </span>
                <span className="ship">{card.shipping}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function ConditionBadge({ code, label }: { code: ConditionCode; label: string }) {
  const rank = conditionRank(code);
  return (
    <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${rank})` }}>
      <span className="cond-meter" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <i key={step} className={conditionMeterOn(rank, step) ? "on" : undefined} />
        ))}
      </span>
      {label}
    </span>
  );
}
