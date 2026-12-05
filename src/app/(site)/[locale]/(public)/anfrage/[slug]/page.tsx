import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { InquiryForm } from "@/components/inquiry-form";
import { Link } from "@/i18n/navigation";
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
    <main id="inhalt" className="wrap" style={{ paddingTop: "var(--space-6)" }} data-active-category={listing.category}>
      <div className="crumbs">
        <Link href="/">{locale === "de" ? "Startseite" : "Home"}</Link>
        <span>›</span>
        <Link href={`/angebot/${slug}`}>{listing.title}</Link>
        <span>›</span>
        <b>{locale === "de" ? "Kaufanfrage" : "Purchase enquiry"}</b>
      </div>
      <InquiryForm
        locale={locale}
        slug={slug}
        title={listing.title}
        price={listing.priceMajor.toLocaleString(locale === "de" ? "de-DE" : "en-GB")}
        currency={listing.priceCurrency}
        place={`${listing.city}, ${listing.country}`}
        condition={
          locale === "de"
            ? { new: "Neu", like_new: "Wie neu", good_used: "Gut", used_visible_wear: "Gebraucht", for_parts: "Für Teile" }[listing.condition]
            : { new: "New", like_new: "Like new", good_used: "Good", used_visible_wear: "Used", for_parts: "For parts" }[listing.condition]
        }
        svg={illustrationMarkup(listing.art, `inq-${slug}`)}
        privateSeller={listing.sellerType === "privat"}
      />
    </main>
  );
}
