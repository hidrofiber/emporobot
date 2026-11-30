import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SearchResults } from "@/components/search-results";
import { illustrationMarkup } from "@/components/robot-art";
import { isLocale } from "@/i18n/routing";
import { toSearchCard } from "@/lib/search-hits";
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

function SearchFallback({ heading, loading }: { heading: string; loading: string }) {
  return (
    <div>
      <h1>{heading}</h1>
      <p className="cnt">{loading}</p>
    </div>
  );
}

export default async function SearchPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "market" });
  const hits = publishedSeedListings().map((row, index) => {
    const listing = seedToListing(row);
    return toSearchCard(listing, index, illustrationMarkup(listing.art, `s-${listing.id}`));
  });

  return (
    <main id="inhalt" className="wrap">
      <Suspense fallback={<SearchFallback heading={t("resultsHeading")} loading={t("loadingResults")} />}>
        <SearchResults hits={hits} />
      </Suspense>
    </main>
  );
}
