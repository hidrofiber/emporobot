"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/routing";
import { conditionMeterOn } from "@/lib/condition-meter";
import { formatAmount, type ConditionCode } from "@/lib/sample-catalog";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

const LEVELS: { code: ConditionCode; rank: number }[] = [
  { code: "new", rank: 1 },
  { code: "like_new", rank: 2 },
  { code: "good_used", rank: 3 },
  { code: "used_visible_wear", rank: 4 },
  { code: "for_parts", rank: 5 },
];

const COPY: Record<ConditionCode, { de: string; en: string; titleDe: string; titleEn: string }> = {
  new: {
    titleDe: "Neu",
    titleEn: "New",
    de: "Unbenutzt, originalverpackt oder nachweislich ungebraucht. Keine Gebrauchsspuren, vollständige Unterlagen, keine bekannten Mängel, Originalzubehör vollständig.",
    en: "Unused, original packaging or proven unused. No wear, complete papers, no known faults, original accessories complete.",
  },
  like_new: {
    titleDe: "Wie neu",
    titleEn: "Like new",
    de: "Kaum oder sehr kurz genutzt. Keine sichtbaren Spuren, voll funktionsfähig, wesentliche Teile und Unterlagen vorhanden.",
    en: "Barely or very briefly used. No visible marks, fully working, essential parts and papers present.",
  },
  good_used: {
    titleDe: "Gut gebraucht",
    titleEn: "Good used",
    de: "Regelmäßig genutzt und vollständig funktionsfähig. Leichte, typische Spuren ohne Funktionsbeeinträchtigung. Wartung nachvollziehbar oder offengelegt. Keine offenen sicherheitsrelevanten Mängel.",
    en: "Regularly used and fully working. Light, typical marks that do not affect function. Maintenance is traceable or disclosed. No open safety-relevant faults.",
  },
  used_visible_wear: {
    titleDe: "Gebraucht mit Gebrauchsspuren",
    titleEn: "Used with visible wear",
    de: "Deutlich sichtbare Spuren, Abnutzung oder ältere Komponenten. Funktion im Wesentlichen gegeben, Einschränkungen angeben. Reparaturen nennen, Fotos der Stellen sind Pflicht.",
    en: "Clearly visible marks, wear or older parts. Still essentially working; state the limits. Name repairs. Photos of those spots are required.",
  },
  for_parts: {
    titleDe: "Für Teile/defekt",
    titleEn: "For parts / defective",
    de: "Nicht oder nur eingeschränkt betriebsbereit. Defekte, fehlende Teile oder Sicherheitsmängel vollständig angeben. Verkauf als Ersatzteilträger oder zur Reparatur.",
    en: "Not working, or only partly. State defects, missing parts or safety faults in full. Sold for parts or repair.",
  },
};

export function ListingWizard({ locale, svg }: { locale: Locale; svg: string }) {
  const [level, setLevel] = useState<ConditionCode>("good_used");
  const steps = [
    tx(locale, "Kategorie", "Category"),
    tx(locale, "Basisdaten", "Basics"),
    tx(locale, "Zustand", "Condition"),
    tx(locale, "Preis und Versand", "Price and shipping"),
    tx(locale, "Vorschau", "Preview"),
  ];

  return (
    <div>
      <div className="crumbs">
        <span>{tx(locale, "Startseite", "Home")}</span>
        <span>›</span>
        <b>{tx(locale, "Inserieren", "List")}</b>
      </div>
      <div className="wiz-head">
        <h1 className="form-title">{tx(locale, "Inserat aufgeben", "Create a listing")}</h1>
        <p className="form-lead">
          {tx(
            locale,
            "Zum Start kostenlos. Emporobot vermittelt nur, es gibt keinen Checkout. Zustand und Mängel sind Selbstauskunft.",
            "Free at launch. Emporobot only introduces the parties, there is no checkout. Condition and faults are self-reported.",
          )}
        </p>
      </div>
      <ol className="stepper">
        {steps.map((label, index) => (
          <li key={label} className={index < 2 ? "done" : index === 2 ? "is-on" : undefined}>
            <span className="n">{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      <p className="step-mobile">{tx(locale, "Schritt 3 von 5 · Zustand", "Step 3 of 5 · Condition")}</p>
      <div className="flow flow--wiz">
        <form className="form-card shape-card" onSubmit={(event) => event.preventDefault()}>
          <h2 className="step-title">{tx(locale, "Zustand · Selbstauskunft", "Condition · self-reported")}</h2>
          <p className="form-lead">
            {tx(
              locale,
              "Wähle genau eine feste Stufe. Die Kriterien gelten für alle Inserate. Emporobot prüft das Gerät nicht selbst.",
              "Choose exactly one fixed grade. The criteria apply to every listing. Emporobot does not inspect the machine.",
            )}
          </p>
          <div className="lvls" role="radiogroup" aria-label={tx(locale, "Zustandsstufe", "Condition grade")}>
            {LEVELS.map((item) => {
              const copy = COPY[item.code];
              const on = level === item.code;
              return (
                <label key={item.code} className={on ? "lvl is-on" : "lvl"}>
                  <input
                    className="sr"
                    type="radio"
                    name="condition"
                    checked={on}
                    onChange={() => setLevel(item.code)}
                  />
                  <span className="radio" />
                  <span className="lvl-main">
                    <span className="lvl-head">
                      <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${item.rank})` }}>
                        <span className="cond-meter" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((step) => (
                            <i key={step} className={conditionMeterOn(item.rank, step) ? "on" : undefined} />
                          ))}
                        </span>
                        {locale === "de" ? copy.titleDe : copy.titleEn}
                      </span>
                      <span className="lvl-n">
                        {tx(locale, `Stufe ${item.rank} von 5`, `Grade ${item.rank} of 5`)}
                      </span>
                    </span>
                    <span className="lvl-txt">{locale === "de" ? copy.de : copy.en}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <h3 className="sub-h">{tx(locale, "Pflicht-Checkliste", "Required checklist")}</h3>
          <div className="checks">
            {[
              tx(locale, "Fotos der Gesamtansicht, des Typenschilds und aller sichtbaren Mängel (Pflicht)", "Photos of the whole machine, the nameplate and every visible fault (required)"),
              tx(locale, "Betriebsstunden angegeben oder als unbekannt begründet", "Hours stated, or explained as unknown"),
              tx(locale, "Unfälle, Reparaturen und ersetzte Teile genannt oder „keine bekannt“ bestätigt", "Accidents, repairs and replaced parts named, or “none known” confirmed"),
              tx(locale, "Sicherheitsrelevante Mängel offengelegt oder „keine bekannt“ bestätigt", "Safety-relevant faults disclosed, or “none known” confirmed"),
              tx(locale, "Angaben nach bestem Wissen vollständig und wahr (Selbstauskunft, keine Prüfung durch Emporobot)", "Details complete and true to the best of your knowledge (self-reported, not inspected by Emporobot)"),
            ].map((item) => (
              <label key={item} className="chk is-on">
                <input className="sr" type="checkbox" defaultChecked />
                <span className="box" />
                {item}
              </label>
            ))}
          </div>
          <label className="fld">
            <span>{tx(locale, "Bekannte Mängel und Einschränkungen", "Known faults and limits")}</span>
            <textarea
              className="input textarea shape-ctrl"
              defaultValue={tx(
                locale,
                "Leichte Kratzer am Gehäuse, Funktion laut Selbstauskunft uneingeschränkt. (Beispielangabe)",
                "Light scratches on the housing, function unrestricted according to the seller. (Sample text)",
              )}
            />
            <small>{tx(locale, "Pflichtfeld. Bei Stufe „Neu“ bitte „keine bekannten Mängel“ eintragen.", "Required. For “New”, write “no known faults”.")}</small>
          </label>
          <h3 className="sub-h">{tx(locale, "Fotos", "Photos")}</h3>
          <div className="photos">
            {(locale === "de"
              ? ["Gesamtansicht", "Typenschild", "Steuerung", "Detail / Mängel"]
              : ["Overview", "Nameplate", "Controller", "Detail / faults"]
            ).map((label, index) => (
              <div key={label} className="ph-slot shape-card">
                <span className="robot-art" dangerouslySetInnerHTML={{ __html: index === 0 ? svg : svg }} />
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="note note--muted">
            <b>{tx(locale, "Optionale Partner-Inspektion", "Optional partner inspection")}</b>
            <p id="partner-inspection-note">
              {tx(
                locale,
                "Eine optionale Partner-Inspektion ist geplant, aber noch nicht verfügbar. Ob und wann sie kommt, steht noch nicht fest.",
                "An optional partner inspection is planned but not yet available. Whether and when it will come has not been decided.",
              )}
            </p>
            <button
              type="button"
              className="btn btn-ghost shape-ctrl is-disabled"
              aria-disabled="true"
              aria-describedby="partner-inspection-note"
              onClick={(event) => event.preventDefault()}
            >
              {tx(locale, "Partner-Inspektion anfragen (noch nicht verfügbar)", "Request a partner inspection (not yet available)")}
            </button>
          </div>
          <div className="form-actions form-actions--split">
            <button type="button" className="btn btn-ghost shape-ctrl">
              {tx(locale, "Zurück", "Back")}
            </button>
            <button type="submit" className="btn btn-primary shape-ctrl">
              {tx(locale, "Weiter zu Preis und Versand", "Continue to price and shipping")}
            </button>
          </div>
        </form>
        <aside className="wiz-side">
          <div className="sum shape-card">
            <div className="sum-img">
              <span className="robot-art" dangerouslySetInnerHTML={{ __html: svg }} />
              <span className="ex-tag">{tx(locale, "Beispielbild", "Sample image")}</span>
            </div>
            <div className="sum-body">
              <span className="overline">{tx(locale, "Live-Vorschau deiner Karte", "Live preview of your card")}</span>
              <h3>Kairo H1 Forschungsplattform</h3>
              <span className="price">
                {formatAmount(locale, 12400)}
                <small>EUR</small>
              </span>
              <p className="sum-meta">{tx(locale, "DE · Köln · Versand weltweit", "DE · Cologne · worldwide shipping")}</p>
            </div>
          </div>
          <div className="note">
            <b>{tx(locale, "Tipp", "Tip")}</b>
            <p>
              {tx(
                locale,
                "Ehrliche Angaben und Fotos aller Mängel führen zu besseren Anfragen. Die Stufe ist später in Suche und Detailseite gut sichtbar.",
                "Honest details and photos of every fault lead to better enquiries. The grade stays visible in search and on the detail page.",
              )}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
