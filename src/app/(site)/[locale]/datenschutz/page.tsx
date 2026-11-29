import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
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
  const t = await getTranslations({ locale, namespace: "legal" });
  return pageMetadata({
    locale,
    title: t("privacyTitle"),
    description: t("privacyDescription"),
    path: "/datenschutz",
  });
}

export default async function DatenschutzPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "legal" });

  return (
    <main id="inhalt" className="py-16 pb-24">
      <div className="wrap">
        <h1 className="mb-4 font-display text-3xl font-semibold tracking-display">{t("privacyTitle")}</h1>
        <p className="max-w-narrow text-ink-secondary">{t("privacyBody")}</p>
        <p className="mt-6">
          <Link href="/" className="text-accent underline decoration-1 underline-offset-[0.18em] hover:text-accent-hover">
            {t("back")}
          </Link>
        </p>
      </div>
    </main>
  );
}
