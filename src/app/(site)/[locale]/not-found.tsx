import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PublicFrame } from "@/components/public-frame";
import { isLocale, routing } from "@/i18n/routing";
import { getHomeCatalog } from "@/lib/sample-catalog";

export default async function NotFound() {
  const current = await getLocale();
  const locale = isLocale(current) ? current : routing.defaultLocale;
  const t = await getTranslations("notFound");
  const nav = await getTranslations({ locale, namespace: "nav" });
  const sample = getHomeCatalog().source === "sample" ? await getTranslations({ locale, namespace: "market" }) : null;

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
