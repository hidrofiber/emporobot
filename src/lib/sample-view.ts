import { sampleCatalog } from "@/data/sample-catalog";

export type CatalogueCopy = {
  banner: string;
  detail: string;
  title: string;
  intro: string;
  back: string;
  seller: string;
  approx: string;
};

export type CatalogueListingView = {
  id: string;
  title: string;
  description: string;
  category: string;
  categorySlug: string;
  condition: string;
  price: string;
  approx: string | null;
  place: string;
  seller: string;
  image: string;
  alt: string;
  defects: string | null;
  customs: string | null;
};

function formatMoney(amountMinor: number, currency: string, exponent: number, locale: "de" | "en") {
  const value = amountMinor / 10 ** exponent;
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(value);
}

function exponentOf(code: string) {
  const table = sampleCatalog.currencies as Record<string, { readonly exponent: number }>;
  return table[code]?.exponent ?? 2;
}

export function catalogueListings(locale: "de" | "en", copy: CatalogueCopy, imageBase: string) {
  const prefix = imageBase.endsWith("/") ? imageBase.slice(0, -1) : imageBase;
  return sampleCatalog.listings.map((listing): CatalogueListingView => {
    const exponent = exponentOf(listing.priceCurrency);
    const rate = sampleCatalog.fx.rates.find(
      (row) => row.base === "EUR" && row.quote === listing.priceCurrency,
    );
    let approx: string | null = null;
    if (listing.priceCurrency !== "EUR" && rate) {
      const major = listing.priceAmountMinor / 10 ** exponent;
      const eur = Math.round(major / Number(rate.rate));
      approx = copy.approx.replace("{amount}", formatMoney(eur * 100, "EUR", 2, locale));
    }
    return {
      id: listing.id,
      title: listing.title,
      description: locale === "de" ? listing.descriptionDe : listing.descriptionEn,
      category: locale === "de" ? listing.categoryDe : listing.categoryEn,
      categorySlug: listing.categorySlug,
      condition: locale === "de" ? listing.conditionDe : listing.conditionEn,
      price: formatMoney(listing.priceAmountMinor, listing.priceCurrency, exponent, locale),
      approx,
      place: `${listing.city}, ${listing.country}`,
      seller: listing.sellerName,
      image: `${prefix}/${listing.image}`,
      alt: listing.title,
      defects: locale === "de" ? listing.knownDefectsDe : listing.knownDefectsEn,
      customs: locale === "de" ? listing.customsNoteDe : listing.customsNoteEn,
    };
  });
}
