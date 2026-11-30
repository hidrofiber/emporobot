import { illustrationMarkup } from "@/components/robot-art";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import {
  formatAmount,
  formatSpec,
  publishedSeedListings,
  seedToListing,
  type ConditionCode,
  type SpecKey,
} from "./sample-catalog";

export type SampleCard = {
  id: string;
  title: string;
  svg: string;
  categorySlug: string;
  category: string;
  condition: ConditionCode;
  conditionLabel: string;
  specs: { key: SpecKey; label: string; value: string }[];
  price: string;
  currency: string;
  approx: string | null;
  country: string;
  city: string;
  shipping: string;
  seller: string;
  highlight: boolean;
};

const messages = { de, en };

export function buildSampleCards(locale: "de" | "en"): SampleCard[] {
  const market = messages[locale].market;
  return publishedSeedListings().map((row, index) => {
    const listing = seedToListing(row);
    return {
      id: listing.id,
      title: listing.title,
      svg: illustrationMarkup(listing.art, `sample-${listing.id}`, index === 0 ? { fit: "meet" } : undefined),
      categorySlug: listing.category,
      category: market.categories[listing.category],
      condition: listing.condition,
      conditionLabel: market.conditionShort[listing.condition],
      specs: listing.specs.map((spec) => ({
        key: spec.key,
        label: market.spec[spec.key],
        value: formatSpec(spec, locale),
      })),
      price: formatAmount(locale, listing.priceMajor),
      currency: listing.priceCurrency,
      approx: listing.approxEurMajor == null ? null : `≈ ${formatAmount(locale, listing.approxEurMajor)} €`,
      country: listing.country,
      city: listing.city,
      shipping: market.shipping[listing.shipping],
      seller: market.seller[listing.sellerType],
      highlight: index === 0,
    };
  });
}
