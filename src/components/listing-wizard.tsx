"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { BusinessCustomersNotice } from "@/components/business-customers-notice";
import { ListingPhotoStep } from "@/components/listing-photo-step";
import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import { trackEvent } from "@/lib/analytics/beacon";
import { liveListingPath } from "@/lib/live-catalog";
import { conditionMeterOn } from "@/lib/condition-meter";
import {
  COUNTRIES,
  emptyListingForm,
  formatListingPrice,
  listingNeedsReview,
  LISTING_CURRENCIES,
  majorToMinor,
  SHIPPING_KEYS,
  validateListingStep,
  vatModesForSeller,
  VAT_MODES,
  withOfferType,
  type FieldErrors,
  type ListingForm,
} from "@/lib/listings/form";
import { classifyImageFile, MAX_LISTING_IMAGES } from "@/lib/listings/files";
import { sniffImageType } from "@/lib/listings/exif";
import { prepareImageBytes, rotateClockwiseBytes } from "@/lib/listings/prepare";
import {
  commitRotatedListingImage,
  listingImagePort,
  loadOwnedListing,
  loadSellerReviewHint,
  isProfileRequired,
  saveOwnedListing,
  type ListingImageDraft,
} from "@/lib/listings/store";
import type { ConditionCode, ShippingKey } from "@/lib/sample-catalog";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { emptyProductSafety, safetyIssues, type ProductSafety, type SafetyIssues } from "@/lib/traders/fields";
import { useAuth } from "./auth-provider";
import { useRecoveryCleanup } from "./use-recovery-cleanup";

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

const STEP_SHORT = [
  ["Angaben", "Basics"],
  ["Preis", "Price"],
  ["Zustand", "Condition"],
  ["Bilder", "Photos"],
  ["Vorschau", "Preview"],
] as const;

const STEP_LONG = [
  ["Kategorie & Grunddaten", "Category & basics"],
  ["Preis, Währung & Standort", "Price, currency & location"],
  ["Technik & Zustand", "Specs & condition"],
  ["Bilder", "Photos"],
  ["Vorschau & Veröffentlichen", "Preview & publish"],
] as const;

const SHIPPING_LABELS: Record<ShippingKey, [string, string]> = {
  eu: ["Versand EU", "Shipping EU"],
  worldwide: ["Versand weltweit", "Worldwide shipping"],
  pickup: ["Nur Abholung", "Pickup only"],
  both: ["Versand + Abholung", "Shipping + pickup"],
  pickup_freight: ["Abholung + Spedition", "Pickup + freight"],
};

const VAT_LABELS: Record<(typeof VAT_MODES)[number], [string, string]> = {
  private_no_vat: ["Privatverkauf, ohne MwSt.", "Private sale, no VAT"],
  margin_scheme: ["Differenzbesteuerung", "Margin scheme"],
  plus_vat: ["zzgl. MwSt.", "plus VAT"],
};

export function ListingWizard({ locale }: { locale: Locale }) {
  const auth = useAuth();
  const params = useSearchParams();
  useRecoveryCleanup();
  if (!auth.enabled) {
    return <p className="off-note">{tx(locale, "Noch nicht verfügbar", "Not available yet")}</p>;
  }
  return (
    <ListingWizardForm
      locale={locale}
      ready={auth.ready}
      email={auth.email}
      userId={auth.userId}
      draftId={params.get("entwurf")}
      editId={params.get("bearbeiten")}
    />
  );
}

function ListingWizardForm({
  locale,
  ready,
  email,
  userId,
  draftId,
  editId,
}: {
  locale: Locale;
  ready: boolean;
  email: string | null;
  userId: string | null;
  draftId: string | null;
  editId: string | null;
}) {
  const router = useRouter();
  const fileId = useId();
  const kickerId = useId();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<ListingForm>(emptyListingForm);
  const [images, setImages] = useState<ListingImageDraft[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [listingId, setListingId] = useState<string | null>(editId || draftId);
  const [status, setStatus] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const [sellerType, setSellerType] = useState<string | null>(null);
  const [sellerKnown, setSellerKnown] = useState(false);
  const [traderReady, setTraderReady] = useState(true);
  const [safety, setSafety] = useState<ProductSafety>(emptyProductSafety);
  const [safetyErrors, setSafetyErrors] = useState<SafetyIssues>({});
  const [busy, setBusy] = useState(false);
  const [rotatingKey, setRotatingKey] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const loaded = useRef<string | null>(null);
  const imagesRef = useRef(images);
  const rotateFocus = useRef<string | null>(null);
  const rotateLock = useRef(false);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    if (!ready || !email || !userId) return;
    trackEvent("listing_create_start");
  }, [ready, email, userId]);

  useEffect(() => {
    if (rotatingKey) return;
    const key = rotateFocus.current;
    if (!key) return;
    rotateFocus.current = null;
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement) return;
    document.querySelector<HTMLButtonElement>(`[data-rotate="${CSS.escape(key)}"]`)?.focus();
  }, [rotatingKey]);

  useEffect(() => {
    return () => {
      for (const image of imagesRef.current) {
        if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
      }
    };
  }, []);

  useEffect(() => {
    const id = editId || draftId;
    if (!ready || !email || !userId || !id || loaded.current === id) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    loaded.current = id;
    let cancel = false;
    void loadOwnedListing(supabase, id).then((loadedListing) => {
      if (cancel) return;
      if (!loadedListing) {
        setNotice(tx(locale, "Dieses Inserat gehört nicht zu deinem Konto.", "This listing does not belong to your account."));
        return;
      }
      setForm(loadedListing.form);
      setImages(loadedListing.images);
      setStatus(loadedListing.status);
      setListingId(id);
    });
    return () => {
      cancel = true;
    };
  }, [draftId, editId, email, locale, ready, userId]);

  useEffect(() => {
    if (!ready || !email || !userId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    let cancel = false;
    void loadSellerReviewHint(supabase, userId, listingId).then((hint) => {
      if (cancel) return;
      setReview(listingNeedsReview(hint));
      setSellerType(hint.sellerType);
      setTraderReady(hint.traderReady !== false);
      setSellerKnown(true);
    });
    return () => {
      cancel = true;
    };
  }, [email, listingId, ready, userId]);

  if (!ready) {
    return (
      <p className="off-note" role="status">
        {tx(locale, "Inserat wird geladen.", "Loading the listing.")}
      </p>
    );
  }
  if (!email || !userId) {
    const next = `/inserat/${draftId ? `?entwurf=${draftId}` : editId ? `?bearbeiten=${editId}` : ""}`;
    return (
      <p className="sign-in-note">
        {tx(locale, "Melde dich an, um ein Inserat aufzugeben.", "Sign in to create a listing.")}{" "}
        <Link href={`/anmelden/?next=${encodeURIComponent(next)}`}>{tx(locale, "Anmelden", "Sign in")}</Link>
      </p>
    );
  }

  const kicker = tx(locale, `Schritt ${step} von 5 · ${STEP_LONG[step - 1]![0]}`, `Step ${step} of 5 · ${STEP_LONG[step - 1]![1]}`);
  const knownSeller = sellerKnown ? sellerType : undefined;
  const vatModes = sellerKnown && sellerType === "haendler" ? VAT_MODES : vatModesForSeller("privat");

  function update<K extends keyof ListingForm>(key: K, value: ListingForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (current[key] == null) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function persist(mode: "draft" | "publish") {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || busy || rotatingKey || !userId) return;
    if (sellerKnown && sellerType !== "haendler" && form.vatMode === "plus_vat") {
      setErrors({ vatMode: "vat" });
      setStep(2);
      setNotice(tx(locale, "zzgl. MwSt. ist nur für Händler möglich.", "Plus VAT is only available to dealers."));
      return;
    }
    if (mode === "publish") {
      const problem = validateListingStep(5, form, images.length, knownSeller);
      const safetyProblem = sellerType === "haendler" ? safetyIssues(safety) : {};
      setErrors(problem);
      setSafetyErrors(safetyProblem);
      if (!traderReady || Object.keys(problem).length > 0 || Object.keys(safetyProblem).length > 0) {
        setStep(Object.keys(safetyProblem).length > 0 ? 3 : problem.images ? 4 : problem.defects || problem.disclosure ? 3 : problem.price ? 2 : 1);
        if (!traderReady) {
          setNotice(tx(locale, "Bitte ergänze zuerst die Händlerangaben im Profil.", "Please complete the seller details in your profile first."));
        }
        return;
      }
    }
    setBusy(true);
    setNotice("");
    try {
      const saved = await saveOwnedListing({
        supabase,
        userId,
        locale,
        listingId,
        currentStatus: status,
        mode,
        form,
        images,
        safety: sellerType === "haendler" ? safety : null,
      });
      loaded.current = saved.id;
      setListingId(saved.id);
      setStatus(saved.status);
      const query = saved.status === "draft" ? `entwurf=${saved.id}` : `bearbeiten=${saved.id}`;
      router.replace(`/inserat/?${query}`);
      if (mode === "publish") {
        if (saved.status === "published") trackEvent("listing_published");
        setDone(saved.status);
      }
      else setNotice(tx(locale, "Entwurf gespeichert.", "Draft saved."));
    } catch (error) {
      if (isProfileRequired(error)) {
        router.replace("/registrieren");
        return;
      }
      const message = error instanceof Error ? error.message : "";
      if (message.includes("trader_details_required")) {
        setNotice(tx(locale, "Bitte ergänze zuerst die Händlerangaben im Profil.", "Please complete the seller details in your profile first."));
      } else if (message.includes("product_safety_required")) {
        setNotice(
          status === "published"
            ? tx(locale, "Die Pflichtangaben zur Produktsicherheit bleiben, solange das Inserat veröffentlicht ist.", "The required product-safety details stay in place while the listing is published.")
            : tx(locale, "Bitte ergänze die Produktsicherheitsangaben.", "Please complete the product safety details."),
        );
      } else {
        setNotice(tx(locale, "Das Inserat konnte nicht gespeichert werden.", "The listing could not be saved."));
      }
    } finally {
      setBusy(false);
    }
  }

  function goNext() {
    const problem = validateListingStep(step, form, images.length, knownSeller);
    setErrors(problem);
    if (Object.keys(problem).length === 0) setStep((value) => Math.min(5, value + 1));
  }

  async function addFiles(list: FileList | File[]) {
    const incoming = [...list];
    const notes: string[] = [];
    const accepted: ListingImageDraft[] = [];
    let slots = MAX_LISTING_IMAGES - images.length;
    for (const file of incoming) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const verdict = classifyImageFile({
        name: file.name,
        type: file.type,
        size: file.size,
        bytes,
        remainingSlots: slots,
      });
      if (!verdict.ok) {
        notes.push(fileMessage(locale, file.name, verdict.reason));
        continue;
      }
      const prepared = await prepareImageBytes(bytes, verdict.type);
      const blob = new Blob([prepared.slice().buffer], { type: verdict.type });
      accepted.push({
        localKey: crypto.randomUUID(),
        id: null,
        name: file.name,
        storagePath: null,
        previewUrl: URL.createObjectURL(blob),
        bytes: prepared,
        contentType: verdict.type,
        isCover: images.length === 0 && accepted.length === 0,
      });
      slots -= 1;
    }
    if (accepted.length > 0) setImages((current) => [...current, ...accepted]);
    setFileNote(notes.join(" "));
  }

  async function rotateImage(localKey: string) {
    // Das Ref kippt vor setState. Ein zweiter Klick in derselben Runde startet
    // keine weitere Drehung, bevor React den Button deaktiviert.
    if (rotateLock.current || rotatingKey || busy) return;
    rotateLock.current = true;
    try {
      const image = imagesRef.current.find((item) => item.localKey === localKey);
      if (!image) return;
      rotateFocus.current = localKey;
      setRotatingKey(localKey);
      setFileNote("");
      let source = image.bytes;
      let type = image.contentType;
      if (!source || !type) {
        const loadedFile = await loadPreviewFile(image.previewUrl);
        source = loadedFile.bytes;
        type = loadedFile.type;
      }
      const rotated = await rotateClockwiseBytes(source, type);
      if (!rotated) throw new Error("rotate_failed");
      let storagePath = image.storagePath;
      if (image.id && image.storagePath) {
        const supabase = getSupabaseBrowserClient();
        if (!supabase || !userId || !listingId) throw new Error("rotate_failed");
        const saved = await commitRotatedListingImage(listingImagePort(supabase), {
          userId,
          listingId,
          imageId: image.id,
          previousPath: image.storagePath,
          bytes: rotated,
          contentType: type,
        });
        storagePath = saved.storagePath;
      }
      const previewUrl = URL.createObjectURL(new Blob([rotated.slice().buffer], { type }));
      const previousUrl = image.previewUrl;
      setImages((current) =>
        current.map((item) =>
          item.localKey === localKey
            ? { ...item, storagePath, previewUrl, bytes: rotated, contentType: type }
            : item,
        ),
      );
      if (previousUrl.startsWith("blob:") && previousUrl !== previewUrl) URL.revokeObjectURL(previousUrl);
    } catch {
      setFileNote(tx(locale, "Das Foto konnte nicht gedreht werden.", "The photo could not be rotated."));
    } finally {
      rotateLock.current = false;
      setRotatingKey(null);
    }
  }

  if (done) {
    const online = done === "published";
    return (
      <div className="wiz-done">
        <h2>{online ? tx(locale, "Inserat ist online", "Listing is online") : tx(locale, "Inserat in Prüfung", "Listing in review")}</h2>
        <p className="lead">
          {online
            ? tx(locale, "Das Inserat ist veröffentlicht.", "The listing is published.")
            : tx(locale, "Dein Inserat wird kurz geprüft, bevor es sichtbar wird.", "Your listing will be reviewed briefly before it becomes visible.")}
        </p>
        <Link className="btn btn-primary shape-ctrl" href="/konto">
          {tx(locale, "Zu den Inseraten", "Go to your listings")}
        </Link>
        {online && listingId && liveListingPath(listingId) ? (
          <Link className="btn btn-ghost shape-ctrl" href={liveListingPath(listingId) ?? "/konto"}>
            {tx(locale, "Inserat ansehen", "View listing")}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <p id={kickerId} className="step-kicker">
        {kicker}
      </p>
      <ol className="stepper" aria-labelledby={kickerId}>
        {STEP_SHORT.map(([de, en], index) => (
          <li key={de} className={index + 1 === step ? "is-on" : undefined} aria-current={index + 1 === step ? "step" : undefined}>
            <span className="n">{index + 1}</span>
            <span className="lbl">{tx(locale, de, en)}</span>
          </li>
        ))}
      </ol>
      <div className="bar" aria-hidden="true">
        <i style={{ width: `${step * 20}%` }} />
      </div>
      {notice ? (
        <p className="status" role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}
      <div className="flow">
        <form className="form-card shape-card wizard-form" onSubmit={(event) => event.preventDefault()}>
          <h2 className="step-title">{tx(locale, STEP_LONG[step - 1]![0], STEP_LONG[step - 1]![1])}</h2>
          {step === 1 ? (
            <StepBasics
              locale={locale}
              form={form}
              errors={errors}
              onChange={update}
              onOffer={(offer) => {
                setForm((current) => withOfferType(current, offer));
                setErrors((current) => {
                  if (current.condition == null) return current;
                  const next = { ...current };
                  delete next.condition;
                  return next;
                });
              }}
            />
          ) : null}
          {step === 2 ? <StepPrice locale={locale} form={form} errors={errors} modes={vatModes} onChange={update} /> : null}
          {step === 3 ? (
            <>
              <StepSpecs locale={locale} form={form} errors={errors} onChange={update} />
              {sellerType === "haendler" ? (
                <SafetyFields locale={locale} safety={safety} errors={safetyErrors} traderReady={traderReady} published={status === "published"} onChange={(next) => { setSafety(next); setSafetyErrors({}); }} />
              ) : null}
            </>
          ) : null}
          {step === 4 ? (
            <ListingPhotoStep
              locale={locale}
              fileId={fileId}
              images={images}
              note={fileNote}
              rotatingKey={rotatingKey}
              onAdd={(files) => void addFiles(files)}
              onChange={setImages}
              onRotate={(key) => void rotateImage(key)}
            />
          ) : null}
          {step === 5 ? <StepPreview locale={locale} form={form} images={images} review={review} errors={errors} /> : null}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost shape-ctrl" disabled={busy || rotatingKey !== null} onClick={() => void persist("draft")}>
              {tx(locale, "Als Entwurf speichern", "Save as draft")}
            </button>
            <span className="spacer" />
            {step > 1 ? (
              <button type="button" className="btn btn-ghost shape-ctrl" onClick={() => setStep((value) => value - 1)}>
                {tx(locale, "Zurück", "Back")}
              </button>
            ) : null}
            {step < 5 ? (
              <button type="button" className="btn btn-primary shape-ctrl" onClick={goNext}>
                {tx(locale, "Weiter", "Continue")}
              </button>
            ) : (
              <button type="button" className="btn btn-primary shape-ctrl" disabled={busy || rotatingKey !== null} onClick={() => void persist("publish")}>
                {tx(locale, "Veröffentlichen", "Publish")}
              </button>
            )}
          </div>
        </form>
        <aside>
          <PreviewCard locale={locale} form={form} images={images} />
        </aside>
      </div>
      <div className="note partner-note">
        <b>{tx(locale, "Optionale Partner-Inspektion", "Optional partner inspection")}</b>
        <p>
          {tx(locale, "Eine optionale Partner-Inspektion ist geplant, aber noch nicht verfügbar. Ob und wann sie kommt, steht noch nicht fest.", "An optional partner inspection is planned but not available yet. Whether and when it will come has not been decided.")}
        </p>
      </div>
    </>
  );
}

function StepBasics({
  locale,
  form,
  errors,
  onChange,
  onOffer,
}: {
  locale: Locale;
  form: ListingForm;
  errors: FieldErrors;
  onChange: <K extends keyof ListingForm>(key: K, value: ListingForm[K]) => void;
  onOffer: (offer: "new" | "used") => void;
}) {
  return (
    <>
      <Field label={tx(locale, "Kategorie", "Category")} error={errors.category} message={tx(locale, "Bitte eine Kategorie wählen.", "Choose a category.")}>
        {(id, described) => (
          <select id={id} className="input shape-ctrl" aria-invalid={errors.category ? true : undefined} aria-describedby={described} value={form.category} onChange={(event) => onChange("category", event.target.value as CategoryId)}>
            {CATEGORY_ORDER.map((id) => (
              <option key={id} value={id}>
                {categoryLabel(locale, id)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <TextField locale={locale} label={tx(locale, "Titel", "Title")} value={form.title} error={errors.title} message={tx(locale, "Bitte einen Titel eintragen.", "Enter a title.")} onChange={(value) => onChange("title", value)} />
      <div className="grid-2">
        <TextField locale={locale} label={tx(locale, "Hersteller", "Maker")} value={form.manufacturer} error={errors.manufacturer} message={tx(locale, "Bitte den Hersteller eintragen.", "Enter the maker.")} onChange={(value) => onChange("manufacturer", value)} />
        <TextField locale={locale} label={tx(locale, "Modell", "Model")} value={form.model} error={errors.model} message={tx(locale, "Bitte das Modell eintragen.", "Enter the model.")} onChange={(value) => onChange("model", value)} />
      </div>
      <fieldset className="types">
        <legend>{tx(locale, "Angebot", "Offer")}</legend>
        <label className="type-card shape-card">
          <input type="radio" name="offer" value="new" checked={form.offerType === "new"} onChange={() => onOffer("new")} />
          <strong>{tx(locale, "Neu", "New")}</strong>
        </label>
        <label className="type-card shape-card">
          <input type="radio" name="offer" value="used" checked={form.offerType === "used"} onChange={() => onOffer("used")} />
          <strong>{tx(locale, "Gebraucht", "Used")}</strong>
        </label>
      </fieldset>
      <fieldset className="lvls">
        <legend className="flabel">{tx(locale, "Zustandsstufe", "Condition grade")}</legend>
        <p className="fhint">{tx(locale, "Wähle genau eine feste Stufe. Emporobot prüft das Gerät nicht selbst.", "Choose exactly one fixed grade. Emporobot does not inspect the machine.")}</p>
        {LEVELS.map((item) => {
          const disabled = form.offerType === "used" && item.code === "new";
          const copy = COPY[item.code];
          return (
            <label key={item.code} className="lvl shape-card">
              <input type="radio" name="condition" value={item.code} disabled={disabled} checked={form.condition === item.code} onChange={() => onChange("condition", item.code)} />
              <span className="lvl-main">
                <span className="lvl-head">
                  <span className="cond shape-badge" style={{ ["--cc" as string]: `var(--color-cond-${item.rank})` }}>
                    <span className="cond-meter" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((dot) => (
                        <i key={dot} className={conditionMeterOn(item.rank, dot) ? "on" : undefined} />
                      ))}
                    </span>
                    {tx(locale, copy.titleDe, copy.titleEn)}
                  </span>
                  <span className="lvl-n">{tx(locale, `Stufe ${item.rank} von 5`, `Grade ${item.rank} of 5`)}</span>
                </span>
                <span className="lvl-txt">{tx(locale, copy.de, copy.en)}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <div className="grid-2">
        <TextField locale={locale} label={tx(locale, "Baujahr", "Year built")} value={form.year} error={errors.year} type="number" message={tx(locale, "Bitte ein Baujahr eintragen.", "Enter the year built.")} onChange={(value) => onChange("year", value)} />
        <TextField locale={locale} label={tx(locale, "Betriebsstunden", "Operating hours")} value={form.operatingHours} error={errors.operatingHours} type="number" hint={tx(locale, "Wenn unbekannt, 0 eintragen und das im nächsten Schritt begründen.", "If unknown, enter 0 and explain it in the next step.")} message={tx(locale, "Bitte die Betriebsstunden eintragen.", "Enter the operating hours.")} onChange={(value) => onChange("operatingHours", value)} />
      </div>
    </>
  );
}

function StepPrice({
  locale,
  form,
  errors,
  modes,
  onChange,
}: {
  locale: Locale;
  form: ListingForm;
  errors: FieldErrors;
  modes: readonly (typeof VAT_MODES)[number][];
  onChange: <K extends keyof ListingForm>(key: K, value: ListingForm[K]) => void;
}) {
  return (
    <>
      <div className="grid-2">
        <TextField locale={locale} label={tx(locale, "Preis", "Price")} value={form.price} error={errors.price} type="number" message={tx(locale, "Bitte einen Preis eintragen.", "Enter a price.")} onChange={(value) => onChange("price", value)} />
        <Field label={tx(locale, "Währung", "Currency")} error={errors.currency} message="">
          {(id) => (
            <select id={id} className="input shape-ctrl" value={form.currency} onChange={(event) => onChange("currency", event.target.value as ListingForm["currency"])}>
              {LISTING_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <fieldset className="types">
        <legend>{tx(locale, "MwSt.", "VAT")}</legend>
        {modes.map((mode) => (
          <label key={mode} className="type-card shape-card">
            <input type="radio" name="vat" value={mode} checked={form.vatMode === mode} onChange={() => onChange("vatMode", mode)} />
            <strong>{tx(locale, VAT_LABELS[mode][0], VAT_LABELS[mode][1])}</strong>
          </label>
        ))}
      </fieldset>
      {errors.vatMode || !modes.includes(form.vatMode) ? (
        <p className="ferr">
          {tx(locale, "zzgl. MwSt. ist nur für Händler möglich. Bitte wähle eine andere Angabe.", "Plus VAT is only available to dealers. Please choose another option.")}
        </p>
      ) : null}
      {form.vatMode === "plus_vat" && modes.includes("plus_vat") ? <BusinessCustomersNotice locale={locale} /> : null}
      <div className="grid-2">
        <Field label={tx(locale, "Land", "Country")} error={errors.country} message="">
          {(id) => (
            <select id={id} className="input shape-ctrl" value={form.country} onChange={(event) => onChange("country", event.target.value)}>
              {COUNTRIES.map(([code, de, en]) => (
                <option key={code} value={code}>
                  {tx(locale, de, en)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <TextField locale={locale} label={tx(locale, "Stadt/PLZ", "City / postcode")} value={form.place} error={errors.place} message={tx(locale, "Bitte Stadt oder PLZ eintragen.", "Enter a city or postcode.")} onChange={(value) => onChange("place", value)} />
      </div>
      <Field label={tx(locale, "Übergabe", "Handover")} error={errors.shipping} message="">
        {(id) => (
          <select id={id} className="input shape-ctrl" value={form.shipping} onChange={(event) => onChange("shipping", event.target.value as ShippingKey)}>
            {SHIPPING_KEYS.map((key) => (
              <option key={key} value={key}>
                {tx(locale, SHIPPING_LABELS[key][0], SHIPPING_LABELS[key][1])}
              </option>
            ))}
          </select>
        )}
      </Field>
      <label className="checkline">
        <input type="checkbox" checked={form.viewing} onChange={(event) => onChange("viewing", event.target.checked)} />
        <span>{tx(locale, "Besichtigung nach Vereinbarung möglich", "Viewing by appointment is possible")}</span>
      </label>
    </>
  );
}

function SafetyFields({
  locale,
  safety,
  errors,
  traderReady,
  published,
  onChange,
}: {
  locale: Locale;
  safety: ProductSafety;
  errors: SafetyIssues;
  traderReady: boolean;
  published: boolean;
  onChange: (next: ProductSafety) => void;
}) {
  function set<K extends keyof ProductSafety>(key: K, value: ProductSafety[K]) {
    onChange({ ...safety, [key]: value });
  }
  return (
    <fieldset className="safety-fields">
      <legend>{tx(locale, "Produktsicherheit", "Product safety")}</legend>
      {!traderReady ? (
        <p className="note">
          {tx(locale, "Die Händlerangaben im Profil sind noch unvollständig.", "The seller details in your profile are still incomplete.")}{" "}
          <Link href="/konto/daten">{tx(locale, "Profil öffnen", "Open profile")}</Link>
        </p>
      ) : null}
      {published ? (
        <p className="fhint">
          {tx(
            locale,
            "Solange das Inserat veröffentlicht ist, kannst du die Pflichtangaben zur Produktsicherheit ergänzen, aber nicht leeren oder löschen.",
            "While the listing is published, you can add to the required product-safety details, but you cannot clear or delete them.",
          )}
        </p>
      ) : null}
      <TextField locale={locale} label={tx(locale, "Herstellername", "Manufacturer name")} value={safety.manufacturerName} error={errors.manufacturerName} message={tx(locale, "Bitte den Hersteller eintragen.", "Enter the manufacturer.")} onChange={(value) => set("manufacturerName", value)} />
      <AreaField locale={locale} label={tx(locale, "Anschrift des Herstellers", "Manufacturer address")} value={safety.manufacturerAddress} error={errors.manufacturerAddress} message={tx(locale, "Bitte die Anschrift eintragen.", "Enter the address.")} onChange={(value) => set("manufacturerAddress", value)} />
      <TextField locale={locale} label={tx(locale, "Kontakt des Herstellers", "Manufacturer contact")} value={safety.manufacturerContact} error={errors.manufacturerContact} hint={tx(locale, "Du kannst eine E-Mail, Webadresse oder Postanschrift eintragen.", "You can enter an email, a web address or a postal address.")} message={errors.manufacturerContact === "long" ? tx(locale, "Der Kontakt ist zu lang.", "The contact is too long.") : tx(locale, "Bitte eine E-Mail, Webadresse oder Postanschrift eintragen.", "Enter an email, a web address or a postal address.")} onChange={(value) => set("manufacturerContact", value)} />
      <label className="checkline">
        <input type="checkbox" checked={safety.manufacturerInEu} onChange={(event) => set("manufacturerInEu", event.target.checked)} />
        <span>{tx(locale, "Der Hersteller ist in der EU niedergelassen.", "The manufacturer is established in the EU.")}</span>
      </label>
      {!safety.manufacturerInEu ? (
        <>
          <TextField locale={locale} label={tx(locale, "Verantwortliche Person in der EU", "Responsible person in the EU")} value={safety.euResponsibleName} error={errors.euResponsibleName} message={tx(locale, "Bitte die verantwortliche Person eintragen.", "Enter the responsible person.")} onChange={(value) => set("euResponsibleName", value)} />
          <AreaField locale={locale} label={tx(locale, "Anschrift der verantwortlichen Person", "Address of the responsible person")} value={safety.euResponsibleAddress} error={errors.euResponsibleAddress} message={tx(locale, "Bitte die Anschrift eintragen.", "Enter the address.")} onChange={(value) => set("euResponsibleAddress", value)} />
          <TextField locale={locale} label={tx(locale, "Kontakt der verantwortlichen Person", "Contact of the responsible person")} value={safety.euResponsibleContact} error={errors.euResponsibleContact} hint={tx(locale, "Du kannst eine E-Mail, Webadresse oder Postanschrift eintragen.", "You can enter an email, a web address or a postal address.")} message={errors.euResponsibleContact === "long" ? tx(locale, "Der Kontakt ist zu lang.", "The contact is too long.") : tx(locale, "Bitte eine E-Mail, Webadresse oder Postanschrift eintragen.", "Enter an email, a web address or a postal address.")} onChange={(value) => set("euResponsibleContact", value)} />
        </>
      ) : null}
      <TextField locale={locale} label={tx(locale, "Produktkennung (Typ, Modell, Serie oder Charge)", "Product identifier (type, model, serial or batch)")} value={safety.productIdentifier} error={errors.productIdentifier} message={tx(locale, "Bitte eine Produktkennung eintragen.", "Enter a product identifier.")} onChange={(value) => set("productIdentifier", value)} />
      <AreaField locale={locale} label={tx(locale, "Warn- und Sicherheitshinweise", "Warnings and safety information")} value={safety.safetyWarnings} error={errors.safetyWarnings} message={tx(locale, "Bitte die Hinweise eintragen.", "Enter the safety information.")} onChange={(value) => set("safetyWarnings", value)} />
      <TextField locale={locale} label={tx(locale, "WEEE-Reg.-Nr., optional", "WEEE registration, optional")} value={safety.weeeRegistration} error={errors.weeeRegistration} message="" hint={tx(locale, "Die Nummer aus dem Elektro-Altgeräte-Register, falls vorhanden.", "The number from the WEEE register, if you have one.")} onChange={(value) => set("weeeRegistration", value)} />
      <TextField locale={locale} label={tx(locale, "LUCID-Nummer, optional", "LUCID number, optional")} value={safety.lucidNumber} error={errors.lucidNumber} message="" hint={tx(locale, "Die Nummer aus dem Verpackungsregister LUCID, falls vorhanden.", "The number from the LUCID packaging register, if you have one.")} onChange={(value) => set("lucidNumber", value)} />
    </fieldset>
  );
}

function StepSpecs({
  locale,
  form,
  errors,
  onChange,
}: {
  locale: Locale;
  form: ListingForm;
  errors: FieldErrors;
  onChange: <K extends keyof ListingForm>(key: K, value: ListingForm[K]) => void;
}) {
  return (
    <>
      <div className="grid-2">
        <TextField locale={locale} label={tx(locale, "Nutzlast", "Payload")} value={form.payload} onChange={(value) => onChange("payload", value)} />
        <TextField locale={locale} label={tx(locale, "Reichweite/Laufzeit", "Reach / runtime")} value={form.reachRuntime} onChange={(value) => onChange("reachRuntime", value)} />
      </div>
      <AreaField locale={locale} label={tx(locale, "Steuerung/Zubehör", "Controller and accessories")} value={form.controller} onChange={(value) => onChange("controller", value)} />
      <AreaField locale={locale} label={tx(locale, "Wartungsnachweis", "Maintenance records")} value={form.maintenance} onChange={(value) => onChange("maintenance", value)} />
      <AreaField
        locale={locale}
        label={tx(locale, "Bekannte Mängel oder Verschleißteile", "Known faults or wear parts")}
        value={form.defects}
        error={errors.defects}
        hint={tx(locale, "Pflichtfeld. Bei Stufe „Neu“ bitte „keine bekannten Mängel“ eintragen.", "Required. For the “New” grade, write “no known faults”.")}
        message={tx(locale, "Bitte bekannte Mängel oder Verschleißteile angeben.", "Describe known faults or wear parts.")}
        onChange={(value) => onChange("defects", value)}
      />
      <label className="checkline">
        <input type="checkbox" checked={form.disclosure} aria-invalid={errors.disclosure ? true : undefined} onChange={(event) => onChange("disclosure", event.target.checked)} />
        <span>{tx(locale, "Angaben nach bestem Wissen vollständig und wahr (Selbstauskunft, keine Prüfung durch Emporobot)", "Details complete and true to the best of your knowledge (self-reported, not inspected by Emporobot)")}</span>
      </label>
      {errors.disclosure ? <p className="ferr">{tx(locale, "Bitte die Selbstauskunft bestätigen.", "Please confirm the self-report.")}</p> : null}
    </>
  );
}

function StepPreview({
  locale,
  form,
  images,
  review,
  errors,
}: {
  locale: Locale;
  form: ListingForm;
  images: ListingImageDraft[];
  review: boolean;
  errors: FieldErrors;
}) {
  const cover = images.find((image) => image.isCover) ?? images[0];
  return (
    <>
      {review ? (
        <p className="note">
          {tx(locale, "Dein Inserat wird kurz geprüft, bevor es sichtbar wird.", "Your listing will be reviewed briefly before it becomes visible.")}
        </p>
      ) : null}
      {errors.images ? <p className="ferr">{tx(locale, "Bitte mindestens ein Foto hinzufügen.", "Add at least one photo.")}</p> : null}
      <dl className="meta">
        <div><dt>{tx(locale, "Titel", "Title")}</dt><dd>{form.title}</dd></div>
        <div><dt>{tx(locale, "Hersteller", "Maker")}</dt><dd>{form.manufacturer}</dd></div>
        <div><dt>{tx(locale, "Modell", "Model")}</dt><dd>{form.model}</dd></div>
        <div><dt>{tx(locale, "Preis", "Price")}</dt><dd>{shownPrice(locale, form.price, form.currency)}</dd></div>
        {form.vatMode === "plus_vat" ? (
          <div><dt>{tx(locale, "MwSt.", "VAT")}</dt><dd><BusinessCustomersNotice locale={locale} /></dd></div>
        ) : null}
        <div><dt>{tx(locale, "Ort", "Place")}</dt><dd>{form.country} · {form.place}</dd></div>
        <div><dt>{tx(locale, "Mängel", "Faults")}</dt><dd>{form.defects}</dd></div>
      </dl>
      {cover ? <img src={cover.previewUrl} alt="" /> : null}
    </>
  );
}

function PreviewCard({ locale, form, images }: { locale: Locale; form: ListingForm; images: ListingImageDraft[] }) {
  const cover = images.find((image) => image.isCover) ?? images[0];
  return (
    <div className="sum shape-card preview-card">
      <div className="ph-art">{cover ? <img src={cover.previewUrl} alt="" /> : null}</div>
      <h3>{form.title || tx(locale, "Vorschau", "Preview")}</h3>
      {form.price ? <span className="price">{shownPrice(locale, form.price, form.currency)}</span> : null}
      <p className="sum-meta">
        {[form.country, form.place, tx(locale, SHIPPING_LABELS[form.shipping][0], SHIPPING_LABELS[form.shipping][1])].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

function shownPrice(locale: Locale, raw: string, currency: string) {
  const minor = majorToMinor(raw);
  if (minor == null) return raw.trim();
  return formatListingPrice(locale, minor / 100, currency);
}

function TextField({
  label,
  value,
  onChange,
  error,
  message,
  hint,
  type = "text",
}: {
  locale: Locale;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  message?: string;
  hint?: string;
  type?: string;
}) {
  return (
    <Field label={label} error={error} message={message} hint={hint}>
      {(id, described) => (
        <input id={id} className="input shape-ctrl" type={type} value={value} aria-invalid={error ? true : undefined} aria-describedby={described} onChange={(event) => onChange(event.target.value)} />
      )}
    </Field>
  );
}

function AreaField({
  label,
  value,
  onChange,
  error,
  message,
  hint,
}: {
  locale: Locale;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  message?: string;
  hint?: string;
}) {
  return (
    <Field label={label} error={error} message={message} hint={hint}>
      {(id, described) => (
        <textarea id={id} className="input textarea shape-ctrl" value={value} aria-invalid={error ? true : undefined} aria-describedby={described} onChange={(event) => onChange(event.target.value)} />
      )}
    </Field>
  );
}

function Field({
  label,
  error,
  message,
  hint,
  children,
}: {
  label: string;
  error?: string;
  message?: string;
  hint?: string;
  children: (id: string, described?: string) => ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const described = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label className="flabel" htmlFor={id}>
        {label}
      </label>
      {children(id, described)}
      {hint ? (
        <p className="fhint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error && message ? (
        <p className="ferr" id={errorId}>
          {message}
        </p>
      ) : null}
    </div>
  );
}

function categoryLabel(locale: Locale, id: CategoryId) {
  const labels: Record<CategoryId, [string, string]> = {
    humanoid: ["Humanoide", "Humanoids"],
    industrial: ["Industrie", "Industrial"],
    service: ["Service", "Service"],
    home: ["Haushalt", "Household"],
    drone: ["Drohnen", "Drones"],
  };
  return tx(locale, labels[id][0], labels[id][1]);
}

async function loadPreviewFile(url: string): Promise<{ bytes: Uint8Array; type: "image/jpeg" | "image/png" | "image/webp" }> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("rotate_fetch_failed");
  const bytes = new Uint8Array(await response.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) throw new Error("rotate_fetch_failed");
  return { bytes, type };
}

function fileMessage(locale: Locale, name: string, reason: "size" | "type" | "count") {
  if (reason === "size") return tx(locale, `„${name}“ ist größer als 8 MB und wurde nicht aufgenommen.`, `“${name}” is larger than 8 MB and was not added.`);
  if (reason === "count") return tx(locale, `„${name}“ wurde nicht aufgenommen. Höchstens 10 Bilder.`, `“${name}” was not added. 10 images is the maximum.`);
  return tx(locale, `„${name}“ hat kein erlaubtes Format. Erlaubt sind JPEG, PNG und WebP.`, `“${name}” is not an allowed format. JPEG, PNG and WebP are allowed.`);
}
