import type { Locale } from "@/i18n/routing";
import { EMPOROBOT_SUPPORT_EMAIL } from "@/lib/contact";
import type { TraderNotice } from "@/lib/traders/fields";

type NoticeRow = { label: string; value: string; href?: string };

const MAIL = /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/;

function isSupportEmail(value: string) {
  return value.trim().toLowerCase() === EMPOROBOT_SUPPORT_EMAIL;
}

function httpsHref(value: string) {
  if (!/^https:\/\//i.test(value)) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return url.href;
  } catch {
    return undefined;
  }
  return undefined;
}

function mailtoHref(value: string) {
  return MAIL.test(value) ? `mailto:${value}` : undefined;
}

function linkFor(value: string) {
  const trimmed = value.trim();
  return httpsHref(trimmed) ?? mailtoHref(trimmed);
}

function traderEmailRow(locale: Locale, email: string): NoticeRow | null {
  const trimmed = email.trim();
  if (!trimmed) return null;
  if (isSupportEmail(trimmed)) {
    return {
      label: locale === "de" ? "Kontakt" : "Contact",
      value: locale === "de" ? "Über den Emporobot-Support" : "Via Emporobot support",
      href: `mailto:${EMPOROBOT_SUPPORT_EMAIL}`,
    };
  }
  return { label: locale === "de" ? "E-Mail" : "Email", value: trimmed, href: mailtoHref(trimmed) };
}

function textRow(label: string, value: string): NoticeRow | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return { label, value: trimmed, href: linkFor(trimmed) };
}

function NoticeValue({ row }: { row: NoticeRow }) {
  if (!row.href) return row.value;
  const external = row.href.startsWith("https:");
  return (
    <a className="kv-contact" href={row.href} rel={external ? "noopener noreferrer nofollow ugc" : undefined}>
      {row.value}
    </a>
  );
}

function NoticeList({ rows }: { rows: NoticeRow[] }) {
  return (
    <dl className="kv">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd className={row.href ? "kv-contact" : undefined}>
            <NoticeValue row={row} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function SellerNotice({ locale, notice }: { locale: Locale; notice: TraderNotice }) {
  const de = locale === "de";
  const rows = [
    textRow(de ? "Firma oder Name" : "Company or name", notice.legalName),
    textRow(de ? "Rechtsform" : "Legal form", notice.legalForm),
    textRow(de ? "Straße" : "Street", notice.street),
    textRow(de ? "Postleitzahl" : "Postcode", notice.postalCode),
    textRow(de ? "Ort" : "City", notice.city),
    textRow(de ? "Land" : "Country", notice.countryCode),
    traderEmailRow(locale, notice.email),
    textRow(de ? "Telefon" : "Phone", notice.phone),
    textRow(de ? "Register" : "Register", [notice.registerName, notice.registerNumber].filter(Boolean).join(" ")),
    textRow(de ? "USt-IdNr." : "VAT number", notice.vatId),
  ].filter((row): row is NoticeRow => row !== null);
  const safety = [
    textRow(de ? "Hersteller" : "Manufacturer", notice.manufacturerName),
    textRow(de ? "Anschrift des Herstellers" : "Manufacturer address", notice.manufacturerAddress),
    textRow(de ? "Kontakt des Herstellers" : "Manufacturer contact", notice.manufacturerContact),
    textRow(de ? "Verantwortliche Person in der EU" : "Responsible person in the EU", notice.euResponsibleName),
    textRow(de ? "Anschrift der verantwortlichen Person" : "Address of the responsible person", notice.euResponsibleAddress),
    textRow(de ? "Kontakt der verantwortlichen Person" : "Contact of the responsible person", notice.euResponsibleContact),
    textRow(de ? "Produktkennung" : "Product identifier", notice.productIdentifier),
    textRow(de ? "Warn- und Sicherheitshinweise" : "Warnings and safety information", notice.safetyWarnings),
    textRow(de ? "WEEE-Reg.-Nr." : "WEEE registration", notice.weeeRegistration),
    textRow(de ? "LUCID-Nummer" : "LUCID number", notice.lucidNumber),
  ].filter((row): row is NoticeRow => row !== null);
  return (
    <section className="panel shape-card seller-notice" aria-labelledby="seller-notice-title">
      <h2 id="seller-notice-title">{de ? "Anbieter" : "Seller details"}</h2>
      <NoticeList rows={rows} />
      {safety.length > 0 ? (
        <>
          <h3>{de ? "Produktsicherheit" : "Product safety"}</h3>
          <NoticeList rows={safety} />
        </>
      ) : null}
    </section>
  );
}
