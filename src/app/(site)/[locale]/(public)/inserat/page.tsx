import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ListingWizard } from "@/components/listing-wizard";
import { illustrationMarkup } from "@/components/robot-art";
import { isLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/site";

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
    <main id="inhalt" className="wrap" style={{ paddingTop: "var(--space-4)" }}>
      <ListingWizard locale={locale} svg={illustrationMarkup("humanoid", "wiz-preview")} />
    </main>
  );
}
