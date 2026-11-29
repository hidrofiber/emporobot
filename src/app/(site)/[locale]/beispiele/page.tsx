import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SampleCatalogue } from "@/components/sample-catalogue";
import { Link } from "@/i18n/navigation";
import { isLocale, type Locale } from "@/i18n/routing";
import type { CatalogueCopy } from "@/lib/sample-view";
import { getBasePath, pageMetadata } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "sample" });
  return {
    ...pageMetadata({
      locale,
      title: t("title"),
      description: t("metaDescription"),
      path: "/beispiele",
    }),
    robots: { index: false, follow: false },
  };
}

function copyFrom(translate: (key: keyof CatalogueCopy) => string): CatalogueCopy {
  return {
    banner: translate("banner"),
    detail: translate("detail"),
    title: translate("title"),
    intro: translate("intro"),
    back: translate("back"),
    seller: translate("seller"),
    approx: translate("approx"),
  };
}

export default async function SampleCataloguePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "sample" });
  const current: Locale = locale;

  return (
    <main id="inhalt" className="py-12 pb-24">
      <div className="wrap">
        <SampleCatalogue locale={current} copy={copyFrom((key) => t(key))} imageBase={getBasePath()} />
        <p className="mt-8">
          <Link href="/" className="text-accent underline decoration-1 underline-offset-[0.18em] hover:text-accent-hover">
            {t("back")}
          </Link>
        </p>
      </div>
    </main>
  );
}
