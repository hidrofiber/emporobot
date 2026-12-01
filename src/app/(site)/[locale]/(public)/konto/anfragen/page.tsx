import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { AccountScreen } from "@/components/account-screen";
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
    title: locale === "de" ? "Kaufanfragen" : "Purchase enquiries",
    description: locale === "de" ? "Eingehende und ausgehende Kaufanfragen." : "Incoming and outgoing purchase enquiries.",
    path: "/konto/anfragen",
  });
}

export default async function EnquiriesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  return <AccountScreen locale={locale} tab="enquiries" />;
}
