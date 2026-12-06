import type { Locale } from "@/i18n/routing";
import type { TraderNotice } from "@/lib/traders/fields";

function contactClass(value: string) {
  return value.includes("@") || /^https?:\/\//i.test(value) ? "kv-contact" : undefined;
}

export function SellerNotice({ locale, notice }: { locale: Locale; notice: TraderNotice }) {
  const de = locale === "de";
  const rows = [
    [de ? "Firma oder Name" : "Company or name", notice.legalName],
    [de ? "Rechtsform" : "Legal form", notice.legalForm],
    [de ? "Straße" : "Street", notice.street],
    [de ? "Postleitzahl" : "Postcode", notice.postalCode],
    [de ? "Ort" : "City", notice.city],
    [de ? "Land" : "Country", notice.countryCode],
    [de ? "E-Mail" : "Email", notice.email],
    [de ? "Telefon" : "Phone", notice.phone],
    [de ? "Register" : "Register", [notice.registerName, notice.registerNumber].filter(Boolean).join(" ")],
    [de ? "USt-IdNr." : "VAT number", notice.vatId],
  ].filter((row) => row[1]);
  const safety = [
    [de ? "Hersteller" : "Manufacturer", notice.manufacturerName],
    [de ? "Anschrift des Herstellers" : "Manufacturer address", notice.manufacturerAddress],
    [de ? "Kontakt des Herstellers" : "Manufacturer contact", notice.manufacturerContact],
    [de ? "Verantwortliche Person in der EU" : "Responsible person in the EU", notice.euResponsibleName],
    [de ? "Anschrift der verantwortlichen Person" : "Address of the responsible person", notice.euResponsibleAddress],
    [de ? "Kontakt der verantwortlichen Person" : "Contact of the responsible person", notice.euResponsibleContact],
    [de ? "Produktkennung" : "Product identifier", notice.productIdentifier],
    [de ? "Warn- und Sicherheitshinweise" : "Warnings and safety information", notice.safetyWarnings],
    [de ? "WEEE-Reg.-Nr." : "WEEE registration", notice.weeeRegistration],
    [de ? "LUCID-Nummer" : "LUCID number", notice.lucidNumber],
  ].filter((row) => row[1]);
  return (
    <section className="panel shape-card seller-notice" aria-labelledby="seller-notice-title">
      <h2 id="seller-notice-title">{de ? "Anbieter" : "Seller details"}</h2>
      <dl className="kv">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={contactClass(value)}>{value}</dd>
          </div>
        ))}
      </dl>
      {safety.length > 0 ? (
        <>
          <h3>{de ? "Produktsicherheit" : "Product safety"}</h3>
          <dl className="kv">
            {safety.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={contactClass(value)}>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </section>
  );
}
