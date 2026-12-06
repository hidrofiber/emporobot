"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requestAccountDeletion } from "@/lib/account/delete-client";
import { EnquiryInbox } from "./enquiry-inbox";
import { liveListingPath } from "@/lib/live-catalog";
import { formatListingPrice } from "@/lib/listings/form";
import { deleteOwnedListing, listOwnedListings, setOwnedStatus, type OwnedListing } from "@/lib/listings/store";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useAuth } from "./auth-provider";
import { ConfirmDialog } from "./confirm-dialog";
import { useRecoveryCleanup } from "./use-recovery-cleanup";

type Tab = "listings" | "enquiries" | "details";

function tx(locale: Locale, de: string, en: string) {
  return locale === "de" ? de : en;
}

function plusVatSwitchHint(locale: Locale) {
  return tx(
    locale,
    "Solange ein Inserat „zzgl. MwSt.“ hat, bleibt das Konto ein Händlerkonto. Stellen Sie die Preisangabe in diesen Inseraten zuerst um.",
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
            ? tx(locale, "Diese Angaben stehen auf deinen Inseraten. Firmenname und USt-IdNr. sind optional.", "These details appear on your listings. Company name and VAT number are optional.")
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
                  {row.status === "published" && liveListingPath(row.id) ? (
                    <Link className="btn btn-ghost shape-ctrl" href={liveListingPath(row.id) ?? "/konto"}>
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
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [plusVatListings, setPlusVatListings] = useState(0);
  const [startedAsDealer, setStartedAsDealer] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancel = false;
    void supabase
      .from("profiles")
      .select("display_name, country, seller_type, company_name, vat_id")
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

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !displayName.trim()) {
      setError(tx(locale, "Bitte einen Anzeigenamen eintragen.", "Enter a display name."));
      return;
    }
    if (sellerType === "privat" && startedAsDealer && plusVatListings > 0) {
      setError(plusVatSwitchHint(locale));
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
        company_name: sellerType === "haendler" ? company.trim() || null : null,
        vat_id: sellerType === "haendler" ? vat.trim() || null : null,
        locale,
      })
      .eq("id", userId);
    setBusy(false);
    if (saveError) {
      const blocked = /plus_vat/i.test(saveError.message);
      setError(
        blocked
          ? plusVatSwitchHint(locale)
          : tx(locale, "Die Kontodaten konnten nicht gespeichert werden.", "The account details could not be saved."),
      );
      return;
    }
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
          <input id="display-name" className="input shape-ctrl" name="display_name" autoComplete="nickname" value={displayName} aria-invalid={error ? true : undefined} onChange={(event) => { setDisplayName(event.target.value); setError(""); }} />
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
            <input type="radio" name="seller_type" value="privat" checked={sellerType === "privat"} onChange={() => { setSellerType("privat"); setError(""); }} />
            <strong>{tx(locale, "Privat", "Private")}</strong>
          </label>
          <label className="type-card shape-card">
            <input type="radio" name="seller_type" value="haendler" checked={sellerType === "haendler"} onChange={() => { setSellerType("haendler"); setError(""); }} />
            <strong>{tx(locale, "Händler", "Business")}</strong>
          </label>
        </fieldset>
        {sellerType === "privat" && startedAsDealer && plusVatListings > 0 ? (
          <p className="ferr" role="status">
            {plusVatSwitchHint(locale)}
          </p>
        ) : null}
        {sellerType === "haendler" ? (
          <>
            <div className="field">
              <label className="flabel" htmlFor="company">
                {tx(locale, "Firmenname, optional", "Company name, optional")}
              </label>
              <input id="company" className="input shape-ctrl" name="company_name" autoComplete="organization" value={company} onChange={(event) => { setCompany(event.target.value); setError(""); }} />
            </div>
            <div className="field">
              <label className="flabel" htmlFor="vat">
                {tx(locale, "USt-IdNr., optional", "VAT number, optional")}
              </label>
              <input id="vat" className="input shape-ctrl" name="vat_id" value={vat} onChange={(event) => { setVat(event.target.value); setError(""); }} />
            </div>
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
