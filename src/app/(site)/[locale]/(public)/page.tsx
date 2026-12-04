import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LiveHome } from "@/components/live-home";
import { MarketplaceHome } from "@/components/marketplace-home";
import { PrelaunchOffers } from "@/components/prelaunch-offers";
import { isLocale } from "@/i18n/routing";
import { canonicalUrl, pageMetadata } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    title: t("homeTitle"),
    description: t("description"),
    absoluteTitle: true,
  });
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const meta = await getTranslations({ locale, namespace: "meta" });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Emporobot",
    url: canonicalUrl(locale),
    description: meta("description"),
    inLanguage: locale,
  };

  return (
    <main id="inhalt">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {isSupabaseConfigured() ? <LiveHome locale={locale} prelaunch={<PrelaunchOffers locale={locale} />} /> : <MarketplaceHome locale={locale} />}
    </main>
  );
}
