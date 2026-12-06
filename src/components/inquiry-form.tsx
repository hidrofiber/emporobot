import type { Locale } from "@/i18n/routing";
import { isSampleListing } from "@/lib/indexing";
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
  if (isSampleListing(slug)) {
    return (
      <div className="flow">
        <section className="form-card shape-card" aria-labelledby="sample-enquiry-title">
          <p role="note" data-sample-sale-banner="" className="sample-sale-banner">
            {tx(locale, "Beispielinserat – nicht kaufbar", "Sample listing – not for sale")}
          </p>
          <h1 id="sample-enquiry-title" className="form-title">
            {tx(locale, "Kaufanfrage", "Purchase enquiry")}
          </h1>
          {privateSeller ? <PrivateSaleNotice locale={locale} /> : null}
          <button type="button" className="btn shape-ctrl" disabled aria-describedby="sample-sale-reason">
            {tx(locale, "Noch nicht verfügbar", "Not available yet")}
          </button>
          <p id="sample-sale-reason" className="price-hint">
            {tx(
              locale,
              "Das ist ein Beispielinserat. Du kannst hier keine Kaufanfrage senden.",
              "This is a sample listing. You can’t send a purchase enquiry here.",
            )}
          </p>
        </section>
        <aside className="sum shape-card">
          <div className="sum-img">
            <span className="robot-art" dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
          <div className="sum-body">
            <h2>{title}</h2>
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

  return null;
}
