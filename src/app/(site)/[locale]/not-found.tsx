import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicFrame } from "@/components/public-frame";
import { isLocale, routing } from "@/i18n/routing";
import { NOINDEX_ROBOTS } from "@/lib/indexing";
import { showSampleNotices } from "@/lib/footer-sample";
import { publishedSeedListings } from "@/lib/sample-catalog";
import { getOrigin } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(getOrigin()),
  robots: NOINDEX_ROBOTS,
};

export default async function NotFound() {
  const current = await getLocale();
  const locale = isLocale(current) ? current : routing.defaultLocale;
  const t = await getTranslations("notFound");
  const nav = await getTranslations({ locale, namespace: "nav" });
  const sample = showSampleNotices(publishedSeedListings())
    ? await getTranslations({ locale, namespace: "market" })
    : null;

  return (
    <PublicFrame
      skip={nav("skip")}
      locale={locale}
      sample={sample ? { label: sample("sampleLabel"), text: sample("sampleText") } : null}
    >
      <main id="inhalt" data-not-found="" className="legal">
        <div className="wrap">
          <h1>{t("title")}</h1>
          <p>{t("text")}</p>
          <p className="mt-6">
            <Link href="/">{t("home")}</Link>
          </p>
        </div>
      </main>
    </PublicFrame>
  );
}
