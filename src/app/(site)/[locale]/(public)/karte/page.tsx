import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { OfferCard } from "@/components/offer-card";
import { SaveButton } from "@/components/save-button";
import { isLocale, type Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { formatAmount, getHomeCatalog } from "@/lib/sample-catalog";
import { pageMetadata } from "@/lib/site";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  return pageMetadata({
    locale,
    title: locale === "de" ? "Angebotskarte" : "Offer card",
    description:
      locale === "de"
        ? "Varianten der Angebotskarte: Standard, Fokus, für Teile, ohne Bild."
        : "Offer card variants: standard, focus, for parts, no photo.",
    path: "/karte",
  });
}

export default async function CardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const catalog = getHomeCatalog();
  const listings = [...catalog.recommended, ...catalog.fresh];
  const standard = listings[0];
  const focus = listings[1];
  const parts = listings.find((item) => item.forParts) ?? listings[2];
  if (!standard || !focus || !parts) notFound();

  return (
    <main id="inhalt" className="wrap" style={{ paddingTop: "var(--space-8)" }}>
      <h1 className="form-title">{tx(locale, "Angebotskarte", "Offer card")}</h1>
      <p className="form-lead">
        {tx(
          locale,
          "Bild, Preis in Verkäuferwährung, Zustandsstufe als Badge, Standort, 2–3 technische Daten, Merken und Verkäufertyp.",
          "Image, price in the seller’s currency, condition badge, location, two or three specs, save, and seller type.",
        )}
      </p>
      <div className="kgrid">
        <div>
          <p className="klabel">{tx(locale, "Standard", "Standard")}</p>
          <OfferCard listing={standard} locale={locale} />
        </div>
        <div>
          <p className="klabel">{tx(locale, "Hover / Fokus", "Hover / focus")}</p>
          <OfferCard listing={{ ...focus, highlight: false }} locale={locale} emphasized />
        </div>
        <div>
          <p className="klabel">{tx(locale, "Für Teile / defekt", "For parts / defective")}</p>
          <OfferCard listing={parts} locale={locale} />
        </div>
        <div>
          <p className="klabel">{tx(locale, "Ohne Bild", "No photo")}</p>
          <article className="card shape-card">
            <div className="card-media">
              <div className="noimg">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" />
                  <circle cx="9" cy="10" r="2" />
                  <path d="M3 17l5-4 4 3 3-2 6 4" />
                </svg>
                <span>{tx(locale, "Noch kein Foto vom Verkäufer", "No photo from the seller yet")}</span>
              </div>
            </div>
            <span
              className="cond shape-badge"
              style={{ ["--cc" as string]: "var(--color-cond-1)", ["--cbg" as string]: "var(--color-cond-1-bg)" }}
              title={tx(locale, "Zustand (Selbstauskunft): Neu", "Condition (self-reported): New")}
            >
              <span className="cond-meter" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((step) => (
                  <i key={step} className={conditionMeterOn(1, step) ? "on" : undefined} />
                ))}
              </span>
              {tx(locale, "Neu", "New")}
            </span>
            <SaveButton label={tx(locale, "Merken", "Save")} savedLabel={tx(locale, "Gemerkt", "Saved")} />
            <div className="card-body">
              <div className="card-meta">
                <span>{tx(locale, "Haushalt", "Household")}</span>
                <span className="stype">{tx(locale, "Privat", "Private")}</span>
              </div>
              <h3 className="card-title">Plano X Mähroboter</h3>
              <div className="price-row">
                <span className="price">
                  {formatAmount(locale, 6600)}
                  <small>DKK</small>
                </span>
                <span className="conv">≈ {formatAmount(locale, 885)} €</span>
              </div>
              <div className="loc">
                <span>
                  <span className="cc">DK</span>Kopenhagen
                </span>
                <span className="ship">{tx(locale, "Versand EU", "Shipping EU")}</span>
              </div>
            </div>
          </article>
        </div>
      </div>
      <div className="klegend">
        {(["new", "like_new", "good_used", "used_visible_wear", "for_parts"] as const).map((code, index) => (
          <span key={code} className="cond shape-badge lg" style={{ ["--cc" as string]: `var(--color-cond-${index + 1})` }}>
            <span className="cond-meter" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((step) => (
                <i key={step} className={conditionMeterOn(index + 1, step) ? "on" : undefined} />
              ))}
            </span>
            {tx(
              locale,
              ["Neu", "Wie neu", "Gut gebraucht", "Gebraucht mit Gebrauchsspuren", "Für Teile/defekt"][index] ?? "",
              ["New", "Like new", "Good used", "Used with visible wear", "For parts / defective"][index] ?? "",
            )}
          </span>
        ))}
      </div>
    </main>
  );
}
