import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/site";
import { AuthCallback } from "./auth-callback";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "auth" });
  return pageMetadata({
    locale,
    title: t("callbackTitle"),
    description: t("callbackBody"),
    path: "/auth/callback",
  });
}

export default async function AuthCallbackPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "auth" });

  return (
    <main id="inhalt" className="wrap section">
      <h1>{t("callbackTitle")}</h1>
      <AuthCallback />
    </main>
  );
}
