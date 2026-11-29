import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { InquiryForm } from "@/components/inquiry-form";
import { illustrationMarkup } from "@/components/robot-art";
import { isLocale } from "@/i18n/routing";
import { publishedSeedListings, seedToListing } from "@/lib/sample-catalog";
import { pageMetadata } from "@/lib/site";

export function generateStaticParams() {
  return publishedSeedListings().map((row) => ({ slug: row.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  return pageMetadata({
    locale,
    title: locale === "de" ? "Kaufanfrage" : "Purchase enquiry",
    description:
      locale === "de"
        ? "Kaufanfrage an den Verkäufer. Emporobot nimmt keine Zahlung entgegen."
        : "Purchase enquiry to the seller. Emporobot does not take payment.",
    path: `/anfrage/${slug}`,
  });
}

export default async function InquiryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  const row = publishedSeedListings().find((item) => item.id === slug);
  if (!row) notFound();
  const listing = seedToListing(row);

  return (
    <main id="inhalt" className="wrap" style={{ paddingTop: "var(--space-6)" }}>
      <InquiryForm
        locale={locale}
        slug={slug}
        title={listing.title}
        price={listing.priceMajor.toLocaleString(locale === "de" ? "de-DE" : "en-GB")}
        currency={listing.priceCurrency}
        place={`${listing.city}, ${listing.country}`}
        svg={illustrationMarkup(listing.art, `inq-${slug}`)}
      />
    </main>
  );
}
