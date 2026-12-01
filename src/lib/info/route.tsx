import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { InfoArticle } from "@/components/info-page";
import { isLocale } from "@/i18n/routing";
import { infoPage } from "@/lib/info/copy";
import type { InfoSlug } from "@/lib/info/types";
import { pageMetadata } from "@/lib/site";

export function createInfoPage(slug: InfoSlug) {
  async function generateMetadata({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }): Promise<Metadata> {
    const { locale } = await params;
    if (!isLocale(locale)) return {};
    setRequestLocale(locale);
    const t = await getTranslations({ locale, namespace: "info" });
    return pageMetadata({
      locale,
      title: t(`${slug}.title`),
      description: t(`${slug}.description`),
      path: t(`${slug}.path`),
    });
  }

  async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    setRequestLocale(locale);
    const t = await getTranslations({ locale, namespace: "info" });
    return (
      <InfoArticle
        copy={infoPage(locale, slug)}
        home={t("home")}
        breadcrumb={t("breadcrumb")}
      />
    );
  }

  return { generateMetadata, Page };
}
