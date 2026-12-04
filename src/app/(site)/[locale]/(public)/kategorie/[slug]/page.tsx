import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BrowseIntro } from "@/components/browse-intro";
import { LiveBrowser } from "@/components/live-browser";
import { OfferCard } from "@/components/offer-card";
import { isCategoryId, CATEGORY_ORDER } from "@/lib/catalog";
import { isLocale, type Locale } from "@/i18n/routing";
import { publishedSeedListings, seedToListing } from "@/lib/sample-catalog";
import { pageMetadata } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function generateStaticParams() {
  return CATEGORY_ORDER.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isCategoryId(slug)) return {};
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "market" });
  return pageMetadata({
    locale,
    title: t(`categories.${slug}`),
    description: isSupabaseConfigured()
      ? locale === "de"
        ? `Veröffentlichte Inserate in ${t(`categories.${slug}`)}.`
        : `Published listings in ${t(`categories.${slug}`)}.`
      : t("categoriesSub"),
    path: `/kategorie/${slug}`,
  });
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isCategoryId(slug)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "market" });
  const current: Locale = locale;
  if (isSupabaseConfigured()) {
    return (
      <main id="inhalt" className="wrap" data-active-category={slug} style={{ paddingTop: "var(--space-6)" }}>
        <BrowseIntro home={t("crumbHome")} title={t(`categories.${slug}`)} lead={t("browseLead")} />
        <Suspense fallback={null}>
          <LiveBrowser locale={current} category={slug} />
        </Suspense>
      </main>
    );
  }
  const listings = publishedSeedListings().map(seedToListing).filter((listing) => listing.category === slug);
  return (
    <main id="inhalt" className="wrap" data-active-category={slug} style={{ paddingTop: "var(--space-6)" }}>
      <div className="sec-head">
        <div>
          <h1 className="sec-title">{t(`categories.${slug}`)}</h1>
          <p className="sec-sub">{t("categoriesSub")}</p>
        </div>
      </div>
      <div className="grid">
        {listings.map((listing) => (
          <OfferCard key={listing.id} listing={listing} locale={current} />
        ))}
      </div>
    </main>
  );
}