import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { ListingWizard } from "@/components/listing-wizard";
import { isLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/site";

function tx(locale: string, de: string, en: string) {
  return locale === "de" ? de : en;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  return pageMetadata({
    locale,
    title: locale === "de" ? "Inserat aufgeben" : "Create a listing",
    description:
      locale === "de"
        ? "Roboter inserieren, zum Start kostenlos. Zustand ist Selbstauskunft."
        : "List a robot, free at launch. Condition is self-reported.",
    path: "/inserat",
  });
}

export default async function ListingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  return (
    <main id="inhalt" className="wiz account-page">
      <div className="crumbs">
        <Link href="/">{tx(locale, "Startseite", "Home")}</Link>
        <span aria-hidden="true">›</span>
        <Link href="/konto">{tx(locale, "Konto", "Account")}</Link>
        <span aria-hidden="true">›</span>
        <b>{tx(locale, "Inserieren", "List")}</b>
      </div>
      <div className="wiz-head">
        <h1>{tx(locale, "Inserat aufgeben", "Create a listing")}</h1>
        <p className="lead">
          {tx(
            locale,
            "Zum Start kostenlos. Emporobot vermittelt nur, es gibt keinen Checkout. Zustand und Mängel sind Selbstauskunft.",
            "Free at launch. Emporobot only introduces the parties, there is no checkout. Condition and faults are self-reported.",
          )}
        </p>
      </div>
      <Suspense fallback={null}>
        <ListingWizard locale={locale} />
      </Suspense>
    </main>
  );
}
