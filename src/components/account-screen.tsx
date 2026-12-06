"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requestAccountDeletion } from "@/lib/account/delete-client";
import { focusInvalidAccountField } from "@/lib/account/focus-field";
import { EnquiryInbox } from "./enquiry-inbox";
import { liveListingPath } from "@/lib/live-catalog";
import { formatListingPrice } from "@/lib/listings/form";
import { deleteOwnedListing, listOwnedListings, setOwnedStatus, type OwnedListing } from "@/lib/listings/store";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { emptyTraderProfile, traderIssues, type TraderField, type TraderIssues, type TraderProfile } from "@/lib/traders/fields";
import { useAuth } from "./auth-provider";
import { ConfirmDialog } from "./confirm-dialog";
import { useRecoveryCleanup } from "./use-recovery-cleanup";

type Tab = "listings" | "enquiries" | "details";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

function traderFieldMessage(locale: Locale, field: TraderField, issue: "missing" | "invalid" | "long") {
  const copy: Record<string, [string, string]> = {
    "legalName:missing": ["Bitte Firma oder vollen Namen eintragen.", "Enter the company or full name."],
    "legalName:long": ["Der Name ist zu lang.", "The name is too long."],
    "legalForm:missing": ["Bitte die Rechtsform eintragen.", "Enter the legal form."],
    "legalForm:long": ["Die Rechtsform ist zu lang.", "The legal form is too long."],
    "street:missing": ["Bitte Straße und Hausnummer eintragen.", "Enter the street and number."],
    "street:long": ["Die Straße ist zu lang.", "The street is too long."],
    "postalCode:missing": ["Bitte die Postleitzahl eintragen.", "Enter the postcode."],
    "postalCode:long": ["Die Postleitzahl ist zu lang.", "The postcode is too long."],
    "city:missing": ["Bitte den Ort eintragen.", "Enter the city."],
    "city:long": ["Der Ort ist zu lang.", "The city is too long."],
    "country:invalid": ["Bitte ein Land wählen.", "Choose a country."],
    "email:missing": ["Bitte eine E-Mail-Adresse eintragen.", "Enter an email address."],
    "email:invalid": ["Die E-Mail-Adresse ist nicht gültig.", "The email address is not valid."],
    "phone:long": ["Die Telefonnummer ist zu lang.", "The phone number is too long."],
    "lawfulGoods:missing": ["Bitte bestätige, dass du nur rechtmäßige Waren anbietest.", "Please confirm that you only offer lawful goods."],
  };
  const pair = copy[`${field}:${issue}`];
  return pair ? tx(locale, pair[0], pair[1]) : "";
}

function plusVatSwitchHint(locale: Locale) {
  return tx(
    locale,
    "Solange ein Inserat „zzgl. MwSt.“ hat, bleibt dein Konto ein Händlerkonto. Stelle zuerst die Preisangabe in diesen Inseraten um.",
    "While a listing uses “plus VAT”, the account stays a business account. Change that price note on those listings first.",
  );
}

export function AccountScreen({ locale, tab }: { locale: Locale; tab: Tab }) {
  const auth = useAuth();
  const [deleted, setDeleted] = useState(false);
  useRecoveryCleanup();
  return (
    <main id="inhalt" className="konto account-page">
      <div className="konto-head">
        <h1>{tx(locale, "Mein Konto", "My account")}</h1>
        <p className="lead">
          {tab === "details"
            ? tx(locale, "Diese Angaben stehen auf deinen Inseraten. Als Händler brauchst du Firma und Anschrift; die USt-IdNr. ist optional.", "These details appear on your listings. As a business seller you need a company name and address; the VAT number is optional.")
            : tx(locale, "Inserate, Anfragen und Kontodaten an einem Ort. Emporobot vermittelt nur: Kauf und Zahlung laufen direkt zwischen Käufer und Verkäufer.", "Listings, enquiries and account details in one place. Emporobot only introduces the parties: purchase and payment happen directly between buyer and seller.")}
        </p>
      </div>
      <nav className="tabs" aria-label={tx(locale, "Mein Konto", "My account")}>
        <Link href="/konto" aria-current={tab === "listings" ? "page" : undefined}>
          {tx(locale, "Eigene Inserate", "Your listings")}
        </Link>
        <Link href="/konto/anfragen" aria-current={tab === "enquiries" ? "page" : undefined}>
          {tx(locale, "Kaufanfragen", "Purchase enquiries")}
        </Link>
        <Link href="/konto/daten" aria-current={tab === "details" ? "page" : undefined}>
          {tx(locale, "Kontodaten", "Account details")}
        </Link>
      </nav>
      {deleted ? (
        <p className="status" role="status" aria-live="polite">
          {tx(locale, "Dein Konto wurde gelöscht.", "Your account has been deleted.")}
        </p>
      ) : !auth.enabled ? (
        <p className="off-note">{tx(locale, "Noch nicht verfügbar", "Not available yet")}</p>
      ) : !auth.ready ? (
        <p className="off-note" role="status">
          {tx(locale, "Konto wird geladen.", "Loading your account.")}
        </p>
      ) : !auth.email || !auth.userId ? (
        <SignInNote locale={locale} next={tab === "enquiries" ? "/konto/anfragen/" : tab === "details" ? "/konto/daten/" : "/konto/"} />
      ) : tab === "listings" ? (
        <Listings locale={locale} userId={auth.userId} />
      ) : tab === "enquiries" ? (
        <Enquiries locale={locale} />
      ) : (
        <Details locale={locale} userId={auth.userId} onDeleted={() => setDeleted(true)} />
      )}
    </main>
  );
}

function SignInNote({ locale, next }: { locale: Locale; next: string }) {
  const href = `/anmelden/?next=${encodeURIComponent(next)}`;
  return (
    <p className="sign-in-note">
      {tx(locale, "Melde dich an, um dein Konto zu öffnen.", "Sign in to open your account.")}{" "}
      <Link href={href}>{tx(locale, "Anmelden", "Sign in")}</Link>
    </p>
  );
}

function Listings({ locale, userId }: { locale: Locale; userId: string }) {
  const [rows, setRows] = useState<OwnedListing[] | null>(null);
  const [notice, setNotice] = useState("");
  const [pendingDelete, setPendingDelete] = useState<OwnedListing | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancel = false;
    void listOwnedListings(supabase, userId, locale)
      .then((list) => {
        if (!cancel) setRows(list);
      })
      .catch(() => {
        if (!cancel) setNotice(tx(locale, "Die Inserate konnten nicht geladen werden.", "The listings could not be loaded."));
      });
    return () => {
      cancel = true;
    };
  }, [locale, userId]);

  async function changeStatus(row: OwnedListing, status: "published" | "paused") {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    try {
      const next = await setOwnedStatus(supabase, row.id, status);
      setRows((current) => current?.map((item) => (item.id === row.id ? { ...item, status: next } : item)) ?? current);
      setNotice(tx(locale, "Inserat aktualisiert.", "Listing updated."));
    } catch {
      setNotice(tx(locale, "Die Änderung wurde nicht gespeichert.", "The change was not saved."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: OwnedListing) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    try {
      await deleteOwnedListing(supabase, userId, row.id);
      setRows((current) => current?.filter((item) => item.id !== row.id) ?? current);
      setPendingDelete(null);
      setNotice(tx(locale, "Inserat gelöscht.", "Listing deleted."));
    } catch {
      setNotice(tx(locale, "Das Inserat konnte nicht gelöscht werden.", "The listing could not be deleted."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {notice ? (
        <p className="status" role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}
      {rows == null ? (
        <p className="off-note" role="status">
          {tx(locale, "Inserate werden geladen.", "Loading listings.")}
        </p>
      ) : rows.length === 0 ? (
        <div className="empty shape-card">
          <h2>{tx(locale, "Noch keine Inserate", "No listings yet")}</h2>
          <Link className="btn btn-primary shape-ctrl" href="/inserat">
            {tx(locale, "Erstes Inserat erstellen", "Create your first listing")}
          </Link>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <p className="lead" style={{ margin: 0 }}>
              {tx(locale, "Eigene Inserate", "Your listings")}
            </p>
            <span className="spacer" />
            <Link className="btn btn-primary shape-ctrl" href="/inserat">
              {tx(locale, "Neues Inserat", "New listing")}
            </Link>
          </div>
          <div className="list">
            {rows.map((row) => (
              <article key={row.id} className="listing shape-card">
                <div className="thumb shape-ctrl">{row.coverUrl ? <img src={row.coverUrl} alt="" /> : null}</div>
                <div>
                  <h2>{row.title}</h2>
                  <div className="meta">
                    <StatusBadge locale={locale} status={row.status} />
                    {row.categoryLabel ? <span>{row.categoryLabel}</span> : null}
                    <span className="price">{formatListingPrice(locale, row.priceMinor / 100, row.currency)}</span>
                  </div>
                </div>
                <div className="acts">
                  {row.status === "published" && liveListingPath(row.id, row.title) ? (
                    <Link className="btn btn-ghost shape-ctrl" href={liveListingPath(row.id, row.title) ?? "/konto"}>
                      {tx(locale, "Ansehen", "View")}
                    </Link>
                  ) : null}
                  <Link className="btn btn-ghost shape-ctrl" href={editHref(row)}>
                    {tx(locale, "Bearbeiten", "Edit")}
                  </Link>
                  {row.status === "published" ? (
                    <button type="button" className="btn btn-ghost shape-ctrl" disabled={busy} onClick={() => void changeStatus(row, "paused")}>
                      {tx(locale, "Pausieren", "Pause")}
                    </button>
                  ) : null}
                  {row.status === "paused" ? (
                    <button type="button" className="btn btn-ghost shape-ctrl" disabled={busy} onClick={() => void changeStatus(row, "published")}>
                      {tx(locale, "Aktivieren", "Activate")}
                    </button>
                  ) : null}
                  {row.status === "pending_review" ? null : (
                    <button type="button" className="btn btn-ghost shape-ctrl" disabled={busy} onClick={() => setPendingDelete(row)}>
                      {tx(locale, "Löschen", "Delete")}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      <ConfirmDialog
        key={pendingDelete?.id ?? "closed"}
        open={pendingDelete != null}
        title={tx(locale, "Inserat löschen", "Delete listing")}
        description={tx(locale, "Bitte lies die Folgen, bevor das Inserat gelöscht wird.", "Please read the consequences before the listing is deleted.")}
        consequences={
          locale === "de"
            ? ["Das Inserat verschwindet aus der Suche.", "Die hochgeladenen Bilder werden gelöscht.", "Anfragen zu diesem Inserat werden geschlossen."]
            : ["The listing disappears from search.", "The uploaded photos are deleted.", "Enquiries about this listing are closed."]
        }
        confirmLabel={tx(locale, "Inserat löschen", "Delete listing")}
        cancelLabel={tx(locale, "Abbrechen", "Cancel")}
        busy={busy}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => pendingDelete && void remove(pendingDelete)}
      />
    </>
  );
}

function editHref(row: OwnedListing) {
  const key = row.status === "draft" ? "entwurf" : "bearbeiten";
  return `/inserat/?${key}=${row.id}`;
}

function StatusBadge({ locale, status }: { locale: Locale; status: string }) {
  const t = useTranslations("konto");
  const review = status === "pending_review" || status === "review";
  const label = review
    ? tx(locale, "In Prüfung", "In review")
    : status === "paused"
      ? tx(locale, "Pausiert", "Paused")
      : status === "draft"
        ? tx(locale, "Entwurf", "Draft")
        : status === "sold"
          ? t("statusSold")
          : status === "hidden"
            ? t("statusHidden")
            : tx(locale, "Aktiv", "Active");
  const kind = review
    ? "badge-pruefung"
    : status === "paused"
      ? "badge-pausiert"
      : status === "draft"
        ? "badge-entwurf"
        : status === "sold"
          ? "badge-sold"
          : status === "hidden"
            ? "badge-hidden"
            : "badge-aktiv";
  return (
    <span className={`badge ${kind} shape-badge`}>
      <BadgeIcon status={review ? "review" : status} />
      {label}
    </span>
  );
}

function BadgeIcon({ status }: { status: string }) {
  if (status === "review") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="12" r="8" />
        <path d="M12 8v5l3 2" />
      </svg>
    );
  }
  if (status === "paused") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="7" y="6" width="3.5" height="12" />
        <rect x="13.5" y="6" width="3.5" height="12" />
      </svg>
    );
  }
  if (status === "draft") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M6 4h8l4 4v12H6z" />
        <path d="M14 4v4h4" />
      </svg>
    );
  }
  if (status === "sold") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 8h16l-1.2 11H5.2z" />
        <path d="M8 8V6a4 4 0 0 1 8 0v2" />
      </svg>
    );
  }
  if (status === "hidden") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
        <path d="M4 5l16 16" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M5 12.5l5 5 9-11" />
    </svg>
  );
}

function Enquiries({ locale }: { locale: Locale }) {
  return <EnquiryInbox locale={locale} />;
}

function Details({ locale, userId, onDeleted }: { locale: Locale; userId: string; onDeleted: () => void }) {
  const auth = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("DE");
  const [sellerType, setSellerType] = useState<"privat" | "haendler">("privat");
  const [company, setCompany] = useState("");
  const [vat, setVat] = useState("");
  const [trader, setTrader] = useState<TraderProfile>(emptyTraderProfile);
  const [traderProblems, setTraderProblems] = useState<TraderIssues>({});
  const [nameMissing, setNameMissing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [plusVatListings, setPlusVatListings] = useState(0);
  const [startedAsDealer, setStartedAsDealer] = useState(false);
  const [vatHold, setVatHold] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancel = false;
    void supabase
      .from("profiles")
      .select("display_name, country, city, seller_type, company_name, vat_id, legal_form, street, postal_code, trader_email, phone, register_name, register_number, offers_lawful_goods")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancel || !data) return;
        setDisplayName(String(data.display_name ?? ""));
        setCountry(String(data.country ?? "DE"));
        const dealer = data.seller_type === "haendler";
        setSellerType(dealer ? "haendler" : "privat");
        setStartedAsDealer(dealer);
        setCompany(String(data.company_name ?? ""));
        setVat(String(data.vat_id ?? ""));
        setTrader({
          legalName: String(data.company_name ?? ""),
          legalForm: String(data.legal_form ?? ""),
          street: String(data.street ?? ""),
          postalCode: String(data.postal_code ?? ""),
          city: String(data.city ?? ""),
          country: String(data.country ?? "DE"),
          email: String(data.trader_email ?? ""),
          phone: String(data.phone ?? ""),
          registerName: String(data.register_name ?? ""),
          registerNumber: String(data.register_number ?? ""),
          vatId: String(data.vat_id ?? ""),
          lawfulGoods: data.offers_lawful_goods === true,
        });
      });
    void supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", userId)
      .eq("vat_mode", "plus_vat")
      .then(({ count }) => {
        if (!cancel) setPlusVatListings(count ?? 0);
      });
    return () => {
      cancel = true;
    };
  }, [userId]);

  function dropIssue(key: keyof TraderIssues) {
    setError("");
    setTraderProblems((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const missingName = !displayName.trim();
    setNameMissing(missingName);
    if (sellerType === "privat" && startedAsDealer && plusVatListings > 0) return;
    const nextTrader = { ...trader, legalName: company, vatId: vat, country };
    const problems = sellerType === "haendler" ? traderIssues(nextTrader) : {};
    setTraderProblems(problems);
    if (!supabase || missingName || Object.keys(problems).length > 0) {
      setError(
        Object.keys(problems).length > 0
          ? tx(locale, "Bitte ergänze die Pflichtangaben für Händler.", "Please add the required seller details.")
          : "",
      );
      if (missingName || Object.keys(problems).length > 0) focusInvalidAccountField(missingName, problems);
      return;
    }
    setBusy(true);
    setError("");
    const { error: saveError } = await supabase
      .from("profiles")
      .update({
        display_name: displayName.trim(),
        country,
        seller_type: sellerType,
        ...(sellerType === "haendler" ? { city: nextTrader.city.trim() } : {}),
        company_name: sellerType === "haendler" ? company.trim() : null,
        vat_id: sellerType === "haendler" ? vat.trim() || null : null,
        legal_form: sellerType === "haendler" ? nextTrader.legalForm.trim() : null,
        street: sellerType === "haendler" ? nextTrader.street.trim() : null,
        postal_code: sellerType === "haendler" ? nextTrader.postalCode.trim() : null,
        trader_email: sellerType === "haendler" ? nextTrader.email.trim().toLowerCase() : null,
        phone: sellerType === "haendler" ? nextTrader.phone.trim() || null : null,
        register_name: sellerType === "haendler" ? nextTrader.registerName.trim() || null : null,
        register_number: sellerType === "haendler" ? nextTrader.registerNumber.trim() || null : null,
        offers_lawful_goods: sellerType === "haendler" ? nextTrader.lawfulGoods : false,
        locale,
      })
      .eq("id", userId);
    setBusy(false);
    if (saveError) {
      if (/plus_vat/i.test(saveError.message)) {
        setVatHold(true);
        return;
      }
      setError(tx(locale, "Die Kontodaten konnten nicht gespeichert werden.", "The account details could not be saved."));
      return;
    }
    setNameMissing(false);
    setTraderProblems({});
    setNotice(tx(locale, "Kontodaten gespeichert.", "Account details saved."));
  }

  async function removeAccount() {
    setBusy(true);
    const result = await requestAccountDeletion(locale === "de" ? "LÖSCHEN" : "DELETE");
    if (!result.ok) {
      setBusy(false);
      setError(
        result.error === "last_owner"
          ? tx(locale, "Das letzte Inhaber-Konto kann nicht gelöscht werden.", "The last owner account cannot be deleted.")
          : tx(locale, "Das Konto konnte nicht gelöscht werden.", "The account could not be deleted."),
      );
      return;
    }
    await auth.signOut();
    setOpen(false);
    setBusy(false);
    onDeleted();
  }

  return (
    <>
      {notice ? (
        <p className="status" role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}
      <form className="form-card shape-card profile-form account-form" onSubmit={(event) => void save(event)}>
        <div className="field">
          <label className="flabel" htmlFor="display-name">
            {tx(locale, "Anzeigename", "Display name")}
          </label>
          <input id="display-name" className="input shape-ctrl" name="display_name" autoComplete="nickname" value={displayName} aria-invalid={nameMissing ? true : undefined} aria-describedby={nameMissing ? "display-name-error" : undefined} onChange={(event) => { setDisplayName(event.target.value); setNameMissing(false); setError(""); }} />
          {nameMissing ? <p id="display-name-error" className="ferr" role="status">{tx(locale, "Bitte einen Anzeigenamen eintragen.", "Enter a display name.")}</p> : null}
        </div>
        <div className="field">
          <label className="flabel" htmlFor="country">
            {tx(locale, "Land", "Country")}
          </label>
          <select id="country" className="input shape-ctrl" name="country" value={country} onChange={(event) => { setCountry(event.target.value); setError(""); }}>
            <option value="DE">{tx(locale, "Deutschland", "Germany")}</option>
            <option value="AT">{tx(locale, "Österreich", "Austria")}</option>
            <option value="CH">{tx(locale, "Schweiz", "Switzerland")}</option>
            <option value="FR">{tx(locale, "Frankreich", "France")}</option>
            <option value="NL">{tx(locale, "Niederlande", "Netherlands")}</option>
            <option value="US">{tx(locale, "Vereinigte Staaten", "United States")}</option>
            <option value="GB">{tx(locale, "Vereinigtes Königreich", "United Kingdom")}</option>
          </select>
        </div>
        <fieldset className="types">
          <legend>{tx(locale, "Kontotyp", "Account type")}</legend>
          <label className="type-card shape-card">
            <input type="radio" name="seller_type" value="privat" checked={sellerType === "privat"} onChange={() => { setSellerType("privat"); setError(""); setTraderProblems({}); }} />
            <strong>{tx(locale, "Privat", "Private")}</strong>
          </label>
          <label className="type-card shape-card">
            <input type="radio" name="seller_type" value="haendler" checked={sellerType === "haendler"} onChange={() => { setSellerType("haendler"); setVatHold(false); setError(""); }} />
            <strong>{tx(locale, "Händler", "Business")}</strong>
          </label>
        </fieldset>
        {sellerType === "privat" && (vatHold || (startedAsDealer && plusVatListings > 0)) ? (
          <p className="fhint" role="status">
            {plusVatSwitchHint(locale)}
          </p>
        ) : null}
        {sellerType === "haendler" ? (
          <>
            <div className="field">
              <label className="flabel" htmlFor="company">
                {tx(locale, "Firma oder voller Name", "Company or full name")}
              </label>
              <input id="company" className="input shape-ctrl" name="company_name" autoComplete="organization" value={company} aria-invalid={traderProblems.legalName ? true : undefined} aria-describedby={traderProblems.legalName ? "company-error" : undefined} onChange={(event) => { setCompany(event.target.value); dropIssue("legalName"); }} />
              {traderProblems.legalName ? <p id="company-error" className="ferr" role="status">{traderFieldMessage(locale, "legalName", traderProblems.legalName)}</p> : null}
            </div>
            <div className="field">
              <label className="flabel" htmlFor="legal-form">
                {tx(locale, "Rechtsform", "Legal form")}
              </label>
              <input id="legal-form" className="input shape-ctrl" name="legal_form" value={trader.legalForm} aria-invalid={traderProblems.legalForm ? true : undefined} aria-describedby={traderProblems.legalForm ? "legal-form-error" : undefined} onChange={(event) => { setTrader({ ...trader, legalForm: event.target.value }); dropIssue("legalForm"); }} />
              {traderProblems.legalForm ? <p id="legal-form-error" className="ferr" role="status">{traderFieldMessage(locale, "legalForm", traderProblems.legalForm)}</p> : null}
            </div>
            <div className="field">
              <label className="flabel" htmlFor="street">
                {tx(locale, "Straße und Hausnummer", "Street and number")}
              </label>
              <input id="street" className="input shape-ctrl" name="street" autoComplete="street-address" value={trader.street} aria-invalid={traderProblems.street ? true : undefined} aria-describedby={traderProblems.street ? "street-error" : undefined} onChange={(event) => { setTrader({ ...trader, street: event.target.value }); dropIssue("street"); }} />
              {traderProblems.street ? <p id="street-error" className="ferr" role="status">{traderFieldMessage(locale, "street", traderProblems.street)}</p> : null}
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="flabel" htmlFor="postal">
                  {tx(locale, "Postleitzahl", "Postcode")}
                </label>
                <input id="postal" className="input shape-ctrl" name="postal_code" autoComplete="postal-code" value={trader.postalCode} aria-invalid={traderProblems.postalCode ? true : undefined} aria-describedby={traderProblems.postalCode ? "postal-error" : undefined} onChange={(event) => { setTrader({ ...trader, postalCode: event.target.value }); dropIssue("postalCode"); }} />
                {traderProblems.postalCode ? <p id="postal-error" className="ferr" role="status">{traderFieldMessage(locale, "postalCode", traderProblems.postalCode)}</p> : null}
              </div>
              <div className="field">
                <label className="flabel" htmlFor="city">
                  {tx(locale, "Ort", "City")}
                </label>
                <input id="city" className="input shape-ctrl" name="city" autoComplete="address-level2" value={trader.city} aria-invalid={traderProblems.city ? true : undefined} aria-describedby={traderProblems.city ? "city-error" : undefined} onChange={(event) => { setTrader({ ...trader, city: event.target.value }); dropIssue("city"); }} />
                {traderProblems.city ? <p id="city-error" className="ferr" role="status">{traderFieldMessage(locale, "city", traderProblems.city)}</p> : null}
              </div>
            </div>
            <div className="field">
              <label className="flabel" htmlFor="trader-email">
                {tx(locale, "E-Mail", "Email")}
              </label>
              <input id="trader-email" className="input shape-ctrl" name="trader_email" type="email" autoComplete="email" value={trader.email} aria-invalid={traderProblems.email ? true : undefined} aria-describedby={traderProblems.email ? "trader-email-error" : undefined} onChange={(event) => { setTrader({ ...trader, email: event.target.value }); dropIssue("email"); }} />
              {traderProblems.email ? <p id="trader-email-error" className="ferr" role="status">{traderFieldMessage(locale, "email", traderProblems.email)}</p> : null}
            </div>
            <div className="field">
              <label className="flabel" htmlFor="phone">
                {tx(locale, "Telefon, optional", "Phone, optional")}
              </label>
              <input id="phone" className="input shape-ctrl" name="phone" type="tel" autoComplete="tel" value={trader.phone} aria-invalid={traderProblems.phone ? true : undefined} aria-describedby={traderProblems.phone ? "phone-error" : undefined} onChange={(event) => { setTrader({ ...trader, phone: event.target.value }); dropIssue("phone"); }} />
              {traderProblems.phone ? <p id="phone-error" className="ferr" role="status">{traderFieldMessage(locale, "phone", traderProblems.phone)}</p> : null}
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="flabel" htmlFor="register-name">
                  {tx(locale, "Register, optional", "Register, optional")}
                </label>
                <input id="register-name" className="input shape-ctrl" name="register_name" value={trader.registerName} onChange={(event) => { setTrader({ ...trader, registerName: event.target.value }); setError(""); }} />
              </div>
              <div className="field">
                <label className="flabel" htmlFor="register-number">
                  {tx(locale, "Registernummer, optional", "Register number, optional")}
                </label>
                <input id="register-number" className="input shape-ctrl" name="register_number" value={trader.registerNumber} onChange={(event) => { setTrader({ ...trader, registerNumber: event.target.value }); setError(""); }} />
              </div>
            </div>
            <div className="field">
              <label className="flabel" htmlFor="vat">
                {tx(locale, "USt-IdNr., optional", "VAT number, optional")}
              </label>
              <input id="vat" className="input shape-ctrl" name="vat_id" value={vat} onChange={(event) => { setVat(event.target.value); setError(""); }} />
            </div>
            <label className="checkline">
              <input id="lawful-goods" type="checkbox" checked={trader.lawfulGoods} aria-invalid={traderProblems.lawfulGoods ? true : undefined} aria-describedby={traderProblems.lawfulGoods ? "lawful-error" : undefined} onChange={(event) => { setTrader({ ...trader, lawfulGoods: event.target.checked }); dropIssue("lawfulGoods"); }} />
              <span>{tx(locale, "Ich biete nur Waren an, die dem geltenden Recht entsprechen.", "I only offer goods that comply with applicable law.")}</span>
            </label>
            {traderProblems.lawfulGoods ? <p id="lawful-error" className="ferr" role="status">{traderFieldMessage(locale, "lawfulGoods", traderProblems.lawfulGoods)}</p> : null}
          </>
        ) : null}
        {error ? (
          <p className="ferr" role="status">
            {error}
          </p>
        ) : null}
        <button className="btn btn-primary shape-ctrl" type="submit" disabled={busy}>
          {tx(locale, "Speichern", "Save")}
        </button>
      </form>
      <section className="danger-zone shape-card">
        <h2>{tx(locale, "Konto löschen", "Delete account")}</h2>
        <p className="lead">
          {tx(locale, "Die Löschung ist endgültig und folgt Artikel 17 DSGVO. Gesetzliche Pflichten, die noch gelten, bleiben unberührt.", "Deletion is permanent and follows Article 17 GDPR. Legal duties that still apply are unaffected.")}
        </p>
        <button type="button" className="btn btn-danger shape-ctrl" onClick={() => setOpen(true)}>
          {tx(locale, "Konto löschen…", "Delete account…")}
        </button>
      </section>
      <ConfirmDialog
        key={open ? "delete-open" : "delete-closed"}
        open={open}
        title={tx(locale, "Konto unwiderruflich löschen", "Delete the account permanently")}
        description={tx(locale, "Bitte lies die Folgen und bestätige sie, bevor das Konto gelöscht wird.", "Please read the consequences and confirm them before the account is deleted.")}
        consequences={
          locale === "de"
            ? [
                "Das Konto wird gelöscht und die Anmeldung ist danach nicht mehr möglich.",
                "Deine Inserate und Bilder werden gelöscht.",
                "Anfragen werden geschlossen.",
                "Gesetzliche Nachweise und Meldungen bleiben anonymisiert für die gesetzliche Frist.",
              ]
            : [
                "The account is deleted and you will not be able to sign in afterwards.",
                "Your listings and photos are deleted.",
                "Enquiries are closed.",
                "Legal records and reports stay anonymised for the statutory period.",
              ]
        }
        phrase={locale === "de" ? "LÖSCHEN" : "DELETE"}
        phraseLabel={tx(locale, "Tippe LÖSCHEN, um fortzufahren.", "Type DELETE to continue.")}
        acknowledgeLabel={tx(locale, "Ich habe die Folgen gelesen und möchte das Konto unwiderruflich löschen.", "I have read the consequences and want to delete the account permanently.")}
        confirmLabel={tx(locale, "Konto löschen", "Delete account")}
        cancelLabel={tx(locale, "Abbrechen", "Cancel")}
        busy={busy}
        onClose={() => setOpen(false)}
        onConfirm={() => void removeAccount()}
      />
    </>
  );
}
