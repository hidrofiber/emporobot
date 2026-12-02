import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { AnalyticsGate } from "@/components/analytics-gate";
import { AuthProvider } from "@/components/auth-provider";
import { ThemeBoot } from "@/components/theme-boot";
import { ThemeSync } from "@/components/theme-sync";
import { isLocale, routing } from "@/i18n/routing";
import { fontVariables } from "@/lib/fonts";
import { getOrigin, socialImages } from "@/lib/site";
import "../../globals.css";

export const viewport: Viewport = {
  colorScheme: "dark light",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "meta" });
  const images = socialImages(locale);

  return {
    metadataBase: new URL(getOrigin()),
    applicationName: "Emporobot",
    title: {
      default: t("title"),
      template: "%s · Emporobot",
    },
    description: t("description"),
    openGraph: {
      title: t("title"),
      siteName: "Emporobot",
      locale: locale === "de" ? "de_DE" : "en_US",
      alternateLocale: locale === "de" ? ["en_US"] : ["de_DE"],
      type: "website",
      description: t("description"),
      images: images.openGraph,
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: images.twitter,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages({ locale });

  return (
    <html lang={locale} suppressHydrationWarning className={`${fontVariables} h-full antialiased`}>
      <head>
        <meta name="theme-color" content="" />
        <ThemeBoot />
      </head>
      <body className="min-h-full">
        <ThemeSync />
        <AnalyticsGate />
        <div className="bg-noise" aria-hidden="true" />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AuthProvider>{children}</AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
