import type { ArtId, ConditionCode } from "@/lib/sample-catalog";

export type SearchHit = {
  slug: string;
  title: string;
  art: ArtId;
  condition: ConditionCode;
  category: "humanoid" | "industrial" | "service" | "home" | "drone";
  specs: { de: string; en: string; value: string }[];
  price: string;
  currency: string;
  approx: string | null;
  country: string;
  city: string;
  shippingDe: string;
  shippingEn: string;
  sellerDe: string;
  sellerEn: string;
  saved?: boolean;
};
