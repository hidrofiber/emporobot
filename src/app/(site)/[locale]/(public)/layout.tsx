import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicFrame } from "@/components/public-frame";
import { isLocale } from "@/i18n/routing";
import { getHomeCatalog } from "@/lib/sample-catalog";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function PublicLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "nav" });
  const sample =
    !isSupabaseConfigured() && getHomeCatalog().source === "sample"
      ? await getTranslations({ locale, namespace: "market" })
      : null;

  return (
    <PublicFrame
      skip={t("skip")}
      locale={locale}
      sample={sample ? { label: sample("sampleLabel"), text: sample("sampleText") } : null}
    >
      {children}
    </PublicFrame>
  );
}
