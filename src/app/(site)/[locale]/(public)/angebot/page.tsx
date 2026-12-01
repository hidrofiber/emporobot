import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LiveListing } from "@/components/live-listing";
import { isLocale, type Locale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  return {
    ...pageMetadata({
      locale,
      title: locale === "de" ? "Inserat" : "Listing",
      description:
        locale === "de"
          ? "Veröffentlichtes Inserat aus dem Emporobot-Katalog."
          : "Published listing from the Emporobot catalog.",
      path: "/angebot",
    }),
    robots: { index: false, follow: true },
  };
}

export default async function LiveListingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const current: Locale = locale;
  return (
    <main id="inhalt" className="wrap" style={{ paddingTop: "var(--space-4)" }}>
      <LiveListing locale={current} />
    </main>
  );
}