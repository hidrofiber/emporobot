import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CategoryGrid } from "@/components/category-grid";
import { Hero } from "@/components/hero";
import { StepList } from "@/components/step-list";
import { TrustSection } from "@/components/trust-section";
import { WaitlistForm } from "@/components/waitlist-form";
import { isLocale } from "@/i18n/routing";
import { getSiteUrl, pageMetadata } from "@/lib/site";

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
  const site = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Emporobot",
    url: `${site}/${locale}/`,
    description: meta("description"),
    inLanguage: locale,
  };

  return (
    <main id="inhalt">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Hero />
      <hr className="m-0 border-0 border-t border-line-subtle" />
      <CategoryGrid />
      <TrustSection />
      <StepList />
      <WaitlistForm />
    </main>
  );
}
