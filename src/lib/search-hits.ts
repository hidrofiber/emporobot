import type { ArtId, SampleListing, SellerType, Spec } from "@/lib/sample-catalog";
import { toSearchDocument, type SearchDocument } from "@/lib/search-query";

export type SearchCard = SearchDocument & {
  art: ArtId;
  specs: Spec[];
  priceMajor: number;
  priceCurrency: string;
  approxEur: number | null;
  country: string;
  city: string;
  sellerType: SellerType;
  svg: string;
  saved?: boolean;
};

export function toSearchCard(listing: SampleListing, order: number, svg: string): SearchCard {
  return {
    ...toSearchDocument(listing, order),
    art: listing.art,
    specs: listing.specs,
    priceMajor: listing.priceMajor,
    priceCurrency: listing.priceCurrency,
    approxEur: listing.approxEurMajor,
    country: listing.country,
    city: listing.city,
    sellerType: listing.sellerType,
    svg,
    saved: listing.saved,
  };
}
