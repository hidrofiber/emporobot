import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ListingDetail } from "@/app/(site)/[locale]/(public)/angebot/[slug]/page";
import { isLocale } from "@/i18n/routing";
import { publishedSeedListings, seedToListing } from "@/lib/sample-catalog";
import { pageMetadata } from "@/lib/site";

export function generateStaticParams() {
  return publishedSeedListings().map((row) => ({ id: row.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale)) return {};
  const row = publishedSeedListings().find((item) => item.id === id);
  if (!row) return {};
  setRequestLocale(locale);
  return {
    ...pageMetadata({
      locale,
      title: row.title,
      description: locale === "de" ? row.descriptionDe : row.descriptionEn,
      path: `/beispiele/${id}`,
    }),
    robots: { index: false, follow: false },
  };
}

export default async function SampleDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const row = publishedSeedListings().find((item) => item.id === id);
  if (!row) notFound();
  const t = await getTranslations({ locale, namespace: "sample" });
  const listing = seedToListing(row);

  return (
    <main id="inhalt" className="wrap">
      <div className="crumbs">
        <Link href="/beispiele">{t("title")}</Link>
        <span>›</span>
        <b>{listing.title}</b>
      </div>
      <ListingDetail locale={locale} listing={listing} />
      <p className="mt-8">
        <Link href="/beispiele" className="sec-link">
          {t("back")}
        </Link>
      </p>
    </main>
  );
}
