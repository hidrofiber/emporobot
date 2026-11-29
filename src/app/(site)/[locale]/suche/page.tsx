import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SearchResults } from "@/components/search-results";
import { illustrationMarkup } from "@/components/robot-art";
import { isLocale } from "@/i18n/routing";
import type { SearchHit } from "@/lib/search-hits";
import { publishedSeedListings, seedToListing } from "@/lib/sample-catalog";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "market" });
  return pageMetadata({
    locale,
    title: t("searchTitle"),
    description: t("searchMeta"),
    path: "/suche",
  });
}

export default async function SearchPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const hits: (SearchHit & { svg: string })[] = publishedSeedListings().map((row) => {
    const listing = seedToListing(row);
    return {
      slug: listing.id,
      title: listing.title,
      art: listing.art,
      condition: listing.condition,
      category: listing.category,
      specs: listing.specs.map((spec) => {
        const labels: Record<string, [string, string]> = {
          payload: ["Traglast", "Payload"],
          usefulLoad: ["Nutzlast", "Payload"],
          reach: ["Reichweite", "Reach"],
          hours: ["Betrieb", "Hours"],
          height: ["Größe", "Height"],
          flight: ["Flugzeit", "Flight"],
          runtime: ["Laufzeit", "Runtime"],
          battery: ["Akku", "Battery"],
          sensors: ["Sensorik", "Sensors"],
          axes: ["Achsen", "Axes"],
          radio: ["Funk", "Radio"],
        };
        const label = labels[spec.key] ?? [spec.key, spec.key];
        return {
          de: label[0],
          en: label[1],
          value: spec.kind === "measure" ? `${spec.amount} ${spec.unit}` : spec.text,
        };
      }),
      price: new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 0 }).format(
        listing.priceMajor,
      ),
      currency: listing.priceCurrency,
      approx: listing.approxEurMajor == null ? null : `≈ ${listing.approxEurMajor.toLocaleString(locale === "de" ? "de-DE" : "en-GB")} €`,
      country: listing.country,
      city: listing.city,
      shippingDe: listing.shipping === "worldwide" ? "Versand weltweit" : "Versand EU",
      shippingEn: listing.shipping === "worldwide" ? "Worldwide shipping" : "Shipping EU",
      sellerDe: listing.sellerType === "haendler" ? "Händler" : "Privat",
      sellerEn: listing.sellerType === "haendler" ? "Dealer" : "Private",
      svg: illustrationMarkup(listing.art, `s-${listing.id}`),
    };
  });

  return (
    <main id="inhalt" className="wrap">
      <SearchResults hits={hits} />
    </main>
  );
}
