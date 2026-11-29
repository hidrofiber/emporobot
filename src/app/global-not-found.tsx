import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { routing } from "@/i18n/routing";
import { fontVariables } from "@/lib/fonts";
import { Link } from "@/i18n/navigation";
import "./globals.css";

const locale = routing.defaultLocale;

export const metadata: Metadata = {
  title: "Seite nicht gefunden",
};

export default async function GlobalNotFound() {
  setRequestLocale(locale);
  const messages = await getMessages();
  const t = await getTranslations("notFound");
  const nav = await getTranslations("nav");

  return (
    <html lang={locale} data-theme="dark" className={`${fontVariables} dark h-full antialiased`}>
      <body className="min-h-full">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="relative z-10 flex min-h-full min-w-0 flex-col">
            <a className="skip-link" href="#inhalt">
              {nav("skip")}
            </a>
            <SiteHeader />
            <div className="flex w-full min-w-0 flex-1 flex-col">
              <main id="inhalt" data-not-found="" className="py-16 pb-24">
                <div className="wrap">
                  <h1 className="font-display text-3xl font-semibold tracking-display">{t("title")}</h1>
                  <p className="mt-4 max-w-narrow text-ink-secondary">{t("text")}</p>
                  <p className="mt-6">
                    <Link href="/" className="text-accent underline">
                      {t("home")}
                    </Link>
                  </p>
                </div>
              </main>
            </div>
            <SiteFooter locale={locale} />
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
