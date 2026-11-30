import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { AuthProvider } from "@/components/auth-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeBoot } from "@/components/theme-boot";
import { ThemeSync } from "@/components/theme-sync";
import { routing } from "@/i18n/routing";
import { fontVariables } from "@/lib/fonts";
import { Link } from "@/i18n/navigation";
import { notFoundMetadata } from "@/lib/site";
import "./globals.css";

const locale = routing.defaultLocale;

export const metadata: Metadata = notFoundMetadata();

export default async function GlobalNotFound() {
  setRequestLocale(locale);
  const messages = await getMessages();
  const t = await getTranslations("notFound");
  const nav = await getTranslations("nav");

  return (
    <html lang={locale} suppressHydrationWarning className={`${fontVariables} h-full antialiased`}>
      <head>
        <meta name="theme-color" content="" />
        <ThemeBoot />
      </head>
      <body className="min-h-full">
        <ThemeSync />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AuthProvider>
          <div className="page-bg flex min-h-full min-w-0 flex-col">
            <a className="skip-link" href="#inhalt">
              {nav("skip")}
            </a>
            <SiteHeader />
            <div className="flex w-full min-w-0 flex-1 flex-col">
              <main id="inhalt" data-not-found="" className="legal">
                <div className="wrap">
                  <h1>{t("title")}</h1>
                  <p>{t("text")}</p>
                  <p className="mt-6">
                    <Link href="/">{t("home")}</Link>
                  </p>
                </div>
              </main>
            </div>
            <SiteFooter locale={locale} />
          </div>
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
