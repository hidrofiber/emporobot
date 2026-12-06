import { CATEGORY_ORDER, type CategoryId } from "@/lib/catalog";
import type { ConditionCode, ShippingKey } from "@/lib/sample-catalog";

export const LISTING_CURRENCIES = ["EUR", "USD", "CHF", "GBP"] as const;
export type ListingCurrency = (typeof LISTING_CURRENCIES)[number];

export const VAT_MODES = ["private_no_vat", "margin_scheme", "plus_vat"] as const;
export type VatMode = (typeof VAT_MODES)[number];

export const SHIPPING_KEYS = ["eu", "worldwide", "pickup", "both", "pickup_freight"] as const;

export const COUNTRIES = [
  ["DE", "Deutschland", "Germany"],
  ["AT", "Österreich", "Austria"],
  ["CH", "Schweiz", "Switzerland"],
  ["FR", "Frankreich", "France"],
  ["NL", "Niederlande", "Netherlands"],
  ["BE", "Belgien", "Belgium"],
  ["IT", "Italien", "Italy"],
  ["ES", "Spanien", "Spain"],
  ["PL", "Polen", "Poland"],
  ["GB", "Vereinigtes Königreich", "United Kingdom"],
  ["US", "Vereinigte Staaten", "United States"],
] as const;

export type ListingForm = {
  category: CategoryId;
  title: string;
  manufacturer: string;
  model: string;
  offerType: "new" | "used";
  condition: ConditionCode;
  year: string;
  operatingHours: string;
  price: string;
  currency: ListingCurrency;
  vatMode: VatMode;
  country: string;
  place: string;
  shipping: ShippingKey;
  viewing: boolean;
  payload: string;
  reachRuntime: string;
  controller: string;
  maintenance: string;
  defects: string;
  disclosure: boolean;
};

export type FieldErrors = Partial<Record<keyof ListingForm | "images", string>>;

export function emptyListingForm(): ListingForm {
  return {
    category: "industrial",
    title: "",
    manufacturer: "",
    model: "",
    offerType: "used",
    condition: "good_used",
    year: "",
    operatingHours: "",
    price: "",
    currency: "EUR",
    vatMode: "private_no_vat",
    country: "DE",
    place: "",
    shipping: "pickup",
    viewing: false,
    payload: "",
    reachRuntime: "",
    controller: "",
    maintenance: "",
    defects: "",
    disclosure: false,
  };
}

export function withOfferType(form: ListingForm, offerType: "new" | "used"): ListingForm {
  if (offerType === "new") return { ...form, offerType, condition: "new" };
  if (form.condition === "new") return { ...form, offerType, condition: "like_new" };
  return { ...form, offerType };
}

export function majorToMinor(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ""] = trimmed.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor < 0) return null;
  return minor;
}

export function formatListingPrice(locale: string, amountMajor: number, currency: string) {
  const formatted = new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: Number.isInteger(amountMajor) ? 0 : 2,
    maximumFractionDigits: Number.isInteger(amountMajor) ? 0 : 2,
  }).format(amountMajor);
  return locale === "de" ? `${formatted} ${currency}` : `${currency} ${formatted}`;
}

export function minorToMajor(minor: number): string {
  const whole = Math.trunc(minor / 100);
  const fraction = Math.abs(minor % 100);
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(2, "0")}`;
}

export function splitPlace(value: string): { city: string; postal: string | null } {
  const trimmed = value.trim();
  const tail = trimmed.match(/^(.*?)[,\s]+(\d{4,10})$/);
  if (tail?.[1]?.trim()) return { city: tail[1].trim(), postal: tail[2] ?? null };
  const head = trimmed.match(/^(\d{4,10})[,\s]+(.+)$/);
  if (head?.[2]?.trim()) return { city: head[2].trim(), postal: head[1] ?? null };
  return { city: trimmed, postal: null };
}

export function joinPlace(city: string, postal: string | null) {
  const place = city.trim();
  const code = postal?.trim() ?? "";
  if (place && code) return `${place} ${code}`;
  return place || code;
}

export function composeDescription(form: ListingForm, fallback: string) {
  const parts = [
    form.title,
    form.manufacturer,
    form.model,
    form.payload,
    form.reachRuntime,
    form.controller,
    form.maintenance,
    form.defects,
  ]
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.join("\n") || fallback;
}

const YEAR = /^(19|20)\d{2}$/;

/** „zzgl. MwSt.“ nur für Händler. Ohne bekannten Kontotyp bleiben alle bekannten Modi gültig. */
export function vatModesForSeller(sellerType: string | null | undefined): readonly VatMode[] {
  if (sellerType === "haendler") return VAT_MODES;
  return VAT_MODES.filter((mode) => mode !== "plus_vat");
}

export function validateListingStep(
  step: number,
  form: ListingForm,
  imageCount: number,
  sellerType?: string | null,
): FieldErrors {
  const errors: FieldErrors = {};
  if (step === 1 || step === 5) {
    if (!(CATEGORY_ORDER as readonly string[]).includes(form.category)) errors.category = "category";
    if (!form.title.trim()) errors.title = "title";
    if (!form.manufacturer.trim()) errors.manufacturer = "manufacturer";
    if (!form.model.trim()) errors.model = "model";
    if (!YEAR.test(form.year.trim())) errors.year = "year";
    if (!/^\d+$/.test(form.operatingHours.trim())) errors.operatingHours = "hours";
    if (form.offerType === "used" && form.condition === "new") errors.condition = "condition";
    if (form.offerType === "new" && form.condition !== "new") errors.condition = "condition";
  }
  if (step === 2 || step === 5) {
    const minor = majorToMinor(form.price);
    if (minor == null || minor <= 0) errors.price = "price";
    if (!(LISTING_CURRENCIES as readonly string[]).includes(form.currency)) errors.currency = "currency";
    const allowed = sellerType === undefined ? VAT_MODES : vatModesForSeller(sellerType);
    if (!(allowed as readonly string[]).includes(form.vatMode)) errors.vatMode = "vat";
    if (!/^[A-Z]{2}$/.test(form.country)) errors.country = "country";
    if (!splitPlace(form.place).city) errors.place = "place";
    if (!(SHIPPING_KEYS as readonly string[]).includes(form.shipping)) errors.shipping = "shipping";
  }
  if (step === 3 || step === 5) {
    if (!form.defects.trim()) errors.defects = "defects";
    if (!form.disclosure) errors.disclosure = "disclosure";
  }
  if (step === 5 && imageCount < 1) errors.images = "images";
  return errors;
}

export function listingNeedsReview(input: {
  sellerType: string | null;
  createdAt: string | null;
  otherPublished: number;
  now?: number;
}) {
  if (input.sellerType === "haendler") return true;
  const created = input.createdAt ? Date.parse(input.createdAt) : Number.NaN;
  const now = input.now ?? Date.now();
  if (Number.isFinite(created) && now - created < 30 * 24 * 60 * 60 * 1000) return true;
  return input.otherPublished < 1;
}
