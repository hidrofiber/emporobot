import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { AdminApp } from "@/components/admin/admin-app";
import { isLocale, type Locale } from "@/i18n/routing";
import { adminCopy } from "@/lib/admin/copy";
import { adminRobots } from "@/lib/admin/indexing";
import "@/styles/admin.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  return {
    title: adminCopy(locale).metaTitle,
    robots: adminRobots,
  };
}

export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  return <AdminApp locale={locale as Locale} />;
}
