import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BrowseIntro } from "@/components/browse-intro";
import { LiveBrowser } from "@/components/live-browser";
import { SearchResults } from "@/components/search-results";
import { SearchStaticList } from "@/components/search-static";
import { illustrationMarkup } from "@/components/robot-art";
import { isLocale, type Locale } from "@/i18n/routing";
import { toSearchCard } from "@/lib/search-hits";
import { publishedSeedListings, seedToListing, type ConditionCode } from "@/lib/sample-catalog";
import { getBasePath, pageMetadata } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/config";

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
    description: isSupabaseConfigured()
      ? locale === "de"
        ? "Veröffentlichte Inserate durchsuchen."
        : "Search published listings."
      : t("searchMeta"),
    path: "/suche",
  });
}

const CONDITIONS = ["new", "like_new", "good_used", "used_visible_wear", "for_parts"] as const satisfies readonly ConditionCode[];

export default async function SearchPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "market" });
  const current: Locale = locale;
  if (isSupabaseConfigured()) {
    return (
      <main id="inhalt" className="wrap">
        <BrowseIntro home={t("crumbHome")} title={t("resultsHeading")} lead={t("browseLead")} />
        <Suspense fallback={null}>
          <LiveBrowser locale={current} category={null} />
        </Suspense>
      </main>
    );
  }
  const hits = publishedSeedListings().map((row, index) => {
    const listing = seedToListing(row);
    return toSearchCard(listing, index, illustrationMarkup(listing.art, `s-${listing.id}`));
  });
  const condition = Object.fromEntries(CONDITIONS.map((code) => [code, t(`conditionShort.${code}`)])) as Record<
    ConditionCode,
    string
  >;

  return (
    <main id="inhalt" className="wrap">
      <Suspense
        fallback={
          <SearchStaticList
            hits={hits}
            locale={current}
            basePath={getBasePath()}
            labels={{
              heading: t("resultsHeading"),
              count: t("resultCount", { count: hits.length }),
              note: t("staticResults"),
              home: t("crumbHome"),
              breadcrumb: t("breadcrumb"),
              exampleImage: t("exampleImage"),
              sampleBadge: t("sampleBadge"),
              condition,
            }}
          />
        }
      >
        <SearchResults hits={hits} />
      </Suspense>
    </main>
  );
}
