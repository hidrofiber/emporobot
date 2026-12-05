"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { PrivateSaleNotice } from "./private-sale-notice";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

export function InquiryForm({
  locale,
  slug,
  svg,
  title,
  price,
  currency,
  place,
  condition,
  privateSeller = false,
}: {
  locale: Locale;
  slug: string;
  svg: string;
  title: string;
  price: string;
  currency: string;
  place: string;
  condition: string;
  privateSeller?: boolean;
}) {
  const [ok, setOk] = useState(false);
  const [ack, setAck] = useState(false);
  const [ackError, setAckError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorId = useId();

  useEffect(() => {
    if (ok) headingRef.current?.focus();
  }, [ok]);

  if (ok) {
    return (
      <div className="flow">
        <section className="form-card shape-card ok-card" role="status" aria-live="polite">
          <div className="ok-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12.5 10 17l9-10" />
            </svg>
          </div>
          <h1 ref={headingRef} tabIndex={-1} className="form-title">
            {tx(locale, "Anfrage aufgenommen", "Enquiry received")}
          </h1>
          <p className="form-lead">
            {tx(
              locale,
              "Im fertigen Produkt erhält der Verkäufer jetzt deine Nachricht. In dieser Vorschau wurde nichts versendet.",
              "In the finished product the seller would receive your message. Nothing was sent in this preview.",
            )}
          </p>
          <div className="ok-grid">
            <div className="note">
              <b>{tx(locale, "Wie es weitergeht", "What happens next")}</b>
              <p>
                {tx(
                  locale,
                  "Antwort, Besichtigung, Preis und Zahlung klärt ihr direkt. Emporobot bleibt Vermittler und führt keine Zahlung aus.",
                  "You agree the reply, viewing, price and payment directly. Emporobot stays the introducer and does not take payment.",
                )}
              </p>
            </div>
            <div className="note">
              <b>{tx(locale, "Sicherheit", "Safety")}</b>
              <p>
                {tx(
                  locale,
                  "Zahle nicht ungesichert im Voraus. Lass dir das Gerät zeigen. Bewahre Nachrichten und Vereinbarungen auf.",
                  "Do not pay unsecured in advance. Ask to see the machine. Keep messages and agreements.",
                )}
              </p>
            </div>
          </div>
          <p className="ok-recap">
            <span>{tx(locale, "Deine Anfrage", "Your enquiry")}</span>
            <span className="mono">
              {price} {currency} · {condition} · {place}
            </span>
          </p>
          <div className="form-actions">
            <Link className="btn btn-primary shape-ctrl" href={`/angebot/${slug}`}>
              {tx(locale, "Zurück zum Inserat", "Back to the listing")}
            </Link>
            <Link className="btn btn-ghost shape-ctrl" href="/suche">
              {tx(locale, "Weitere Angebote", "More offers")}
            </Link>
          </div>
        </section>
        <aside className="sum shape-card">
          <div className="sum-img">
            <span className="robot-art" dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <div className="sum-body">
            <h3>{title}</h3>
            <span className="cond shape-badge">{condition}</span>
            <span className="price">
              {price}
              <small>{currency}</small>
            </span>
            <p className="sum-note">{place}</p>
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div className="flow">
      <form
        className="form-card shape-card"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ack) {
            setAckError(true);
            return;
          }
          setAckError(false);
          setOk(true);
        }}
      >
        <h1 className="form-title">{tx(locale, "Kaufanfrage", "Purchase enquiry")}</h1>
        {privateSeller ? <PrivateSaleNotice locale={locale} /> : null}
        <p className="form-lead">
          {tx(
            locale,
            "Keine Zahlung über Emporobot. Deine Anfrage geht an den Verkäufer. Angebot und Lieferung klärt ihr danach direkt.",
            "No payment through Emporobot. Your enquiry goes to the seller. You agree the offer and delivery afterwards.",
          )}
        </p>
        <div className="fgrid">
          <label className="fld">
            <span>{tx(locale, "Name", "Name")}</span>
            <input className="input shape-ctrl" name="name" defaultValue={tx(locale, "Alex Beispiel", "Alex Example")} />
          </label>
          <label className="fld">
            <span>{tx(locale, "E-Mail-Adresse", "Email address")}</span>
            <input className="input shape-ctrl" name="email" type="email" defaultValue="alex@beispiel.de" />
          </label>
        </div>
        <label className="fld">
          <span>{tx(locale, "Lieferland", "Delivery country")}</span>
          <input className="input shape-ctrl" name="country" defaultValue={tx(locale, "Deutschland", "Germany")} />
          <small>{tx(locale, "Damit der Verkäufer Versand, Abholung und mögliche Zollfragen einschätzen kann.", "So the seller can judge shipping, pickup and customs.")}</small>
        </label>
        <div className="fgrid fgrid--offer">
          <label className="fld">
            <span>{tx(locale, "Optionales Angebot", "Optional offer")}</span>
            <input className="input shape-ctrl" name="offer" defaultValue={price} />
          </label>
          <label className="fld">
            <span>{tx(locale, "Währung", "Currency")}</span>
            <input className="input shape-ctrl" name="currency" defaultValue={currency} />
          </label>
        </div>
        <p className="fld-hint">
          {tx(
            locale,
            "Das Angebotsfeld darf leer bleiben. Der Preis im Inserat ist die Vorstellung des Verkäufers, kein verbindliches Angebot der Plattform.",
            "The offer can stay empty. The listing price is the seller’s expectation, not a binding offer from the platform.",
          )}
        </p>
        <label className="fld">
          <span>{tx(locale, "Nachricht", "Message")}</span>
          <textarea className="input textarea shape-ctrl" name="message" defaultValue={tx(locale, `Guten Tag, ist „${title}“ noch verfügbar?`, `Hello, is “${title}” still available?`)} />
        </label>
        <div className="note">
          <b>{tx(locale, "Bitte beachten", "Please note")}</b>
          <ul>
            <li>{tx(locale, "Emporobot leitet die Anfrage nur weiter und nimmt kein Geld entgegen.", "Emporobot only forwards the enquiry and does not take money.")}</li>
            <li>{tx(locale, "Kauf, Zahlung und Versand vereinbarst du direkt mit dem Verkäufer.", "You agree purchase, payment and shipping directly with the seller.")}</li>
            <li>{tx(locale, "Prüfe das Gerät, bevor du zahlst. Emporobot wickelt keine Zahlungen ab und bietet derzeit keinen Käuferschutz.", "Inspect the machine before you pay. Emporobot does not process payments and currently offers no buyer protection.")}</li>
          </ul>
        </div>
        <label className={ack ? "chk is-on" : "chk"}>
          <input
            className="sr"
            type="checkbox"
            checked={ack}
            aria-invalid={ackError || undefined}
            aria-describedby={ackError ? errorId : undefined}
            onChange={(event) => {
              setAck(event.target.checked);
              if (event.target.checked) setAckError(false);
            }}
          />
          <span className="box" />
          {tx(locale, "Ich habe verstanden, dass Emporobot nur vermittelt und nicht Vertragspartei wird.", "I understand that Emporobot only introduces the parties and is not a contracting party.")}
        </label>
        {ackError ? (
          <p id={errorId} className="parts-note">
            {tx(locale, "Bitte bestätigen, dass Emporobot nur vermittelt.", "Please confirm that Emporobot only introduces the parties.")}
          </p>
        ) : null}
        <div className="form-actions">
          <button className="btn btn-primary shape-ctrl" type="submit">
            {tx(locale, "Kaufanfrage senden", "Send purchase enquiry")}
          </button>
          <small>{tx(locale, "Vorschau: Es wird keine Nachricht verschickt.", "Preview: no message is sent.")}</small>
        </div>
      </form>
      <aside className="sum shape-card">
        <div className="sum-img">
          <span className="robot-art" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
        <div className="sum-body">
          <span className="ex-tag">{tx(locale, "Beispielbild", "Sample image")}</span>
          <h3>{title}</h3>
          <span className="price">
            {price}
            <small>{currency}</small>
          </span>
          <p className="sum-note">{place}</p>
        </div>
      </aside>
    </div>
  );
}
