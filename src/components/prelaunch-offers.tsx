import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getHomeCatalog } from "@/lib/sample-catalog";
import { OfferCard } from "./offer-card";

/** Four published sample cards. They link to the static detail pages and stay labelled as samples. */
export async function PrelaunchOffers({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "market" });
  const samples = getHomeCatalog()
    .recommended.slice(0, 4)
    .map((listing) => ({ ...listing, highlight: false }));

  return (
    <div data-prelaunch="">
      <div className="sec-head prelaunch-head">
        <div>
          <h2 className="sec-title">{t("liveEmptyTitle")}</h2>
          <p className="sec-sub">{t("liveEmptyText")}</p>
        </div>
        <Link className="sec-link" href="/beispiele">
          {t("liveEmptyExamples")}
        </Link>
      </div>
      <div className="grid bento">
        {samples.map((listing) => (
          <OfferCard key={listing.id} listing={listing} locale={locale} sampleCallout />
        ))}
      </div>
    </div>
  );
}
