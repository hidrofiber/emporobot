import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { isLocale, routing } from "@/i18n/routing";
import { fontVariables } from "@/lib/fonts";
import { getIconHref, getOrigin } from "@/lib/site";
import "../../globals.css";

export const viewport: Viewport = {
  colorScheme: "dark",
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

  return {
    metadataBase: new URL(getOrigin()),
    icons: { icon: getIconHref() },
    title: {
      default: t("title"),
      template: "%s · Emporobot",
    },
    description: t("description"),
    openGraph: {
      siteName: "Emporobot",
      locale: locale === "de" ? "de_DE" : "en_US",
      type: "website",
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
  const t = await getTranslations({ locale, namespace: "nav" });

  return (
    <html lang={locale} data-theme="dark" className={`${fontVariables} dark h-full antialiased`}>
      <head>
        <meta name="theme-color" content="var(--color-bg-base)" />
      </head>
      <body className="min-h-full">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="relative z-10 flex min-h-full flex-col">
            <a className="skip-link" href="#inhalt">
              {t("skip")}
            </a>
            <SiteHeader />
            <div className="flex w-full min-w-0 flex-1 flex-col">{children}</div>
            <SiteFooter locale={locale} />
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
