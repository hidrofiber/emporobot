import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { AnalyticsGate } from "@/components/analytics-gate";
import { AuthProvider } from "@/components/auth-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeBoot } from "@/components/theme-boot";
import { ThemeSync } from "@/components/theme-sync";
import { isLocale, routing } from "@/i18n/routing";
import { fontVariables } from "@/lib/fonts";
import { getHomeCatalog } from "@/lib/sample-catalog";
import { getOrigin, socialImageUrls } from "@/lib/site";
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
  const images = socialImageUrls();

  return {
    metadataBase: new URL(getOrigin()),
    applicationName: "Emporobot",
    title: {
      default: t("title"),
      template: "%s · Emporobot",
    },
    description: t("description"),
    openGraph: {
      siteName: "Emporobot",
      locale: locale === "de" ? "de_DE" : "en_US",
      type: "website",
      description: t("description"),
      images: [{ url: images.openGraph, width: 1200, height: 630, alt: "Emporobot" }],
    },
    twitter: { card: "summary_large_image", images: [images.twitter] },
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
  const t = await getTranslations({ locale, namespace: "nav" });
  const sample = getHomeCatalog().source === "sample" ? await getTranslations({ locale, namespace: "market" }) : null;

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
          <AuthProvider>
          <div className="page-bg flex min-h-full flex-col">
            <a className="skip-link" href="#inhalt">
              {t("skip")}
            </a>
            {sample ? (
              <p className="demo-bar">
                <strong>{sample("sampleLabel")}</strong>
                {" · "}
                {sample("sampleText")}
              </p>
            ) : null}
            <SiteHeader />
            <div className="flex w-full min-w-0 flex-1 flex-col">{children}</div>
            <SiteFooter locale={locale} />
          </div>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
