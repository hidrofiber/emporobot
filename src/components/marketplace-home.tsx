import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { formatAmount, getHomeCatalog } from "@/lib/sample-catalog";
import { Link } from "@/i18n/navigation";
import { FreshCard, OfferCard } from "./offer-card";
import { WaitlistForm } from "./waitlist-form";
import { RobotArt } from "./robot-art";
import { SearchBox } from "./search-box";

export async function MarketplaceHome({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "market" });
  const catalog = getHomeCatalog();

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <span className="hero-top">
            <i />
            {t("kicker")}
          </span>
          <h1>
            {t("title")}
            <br />
            <span>{t("titleMuted")}</span>
          </h1>
          <p className="hero-sub">{t("lead")}</p>
          <SearchBox />
        </div>
      </section>
      <div className="wrap">
        <section className="section" id="kategorien" style={{ paddingTop: "var(--space-8)" }}>
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t("categoriesTitle")}</h2>
              <p className="sec-sub">{t("categoriesSub")}</p>
            </div>
            <Link className="sec-link" href="/suche">
              {t("allCategories")}
            </Link>
          </div>
          <div className="cats">
            {catalog.categories.map((category) => (
              <Link className="cat" href={`/kategorie/${category.id}`} key={category.id}>
                <div className="cat-img">
                  <RobotArt art={category.art} idPrefix={`cat-${category.id}`} />
                </div>
                <div className="cat-txt">
                  <b>{t(`categories.${category.id}`)}</b>
                  <span>{formatAmount(locale, category.count)}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="section" id="angebote" tabIndex={-1}>
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t("recommendedTitle")}</h2>
              <p className="sec-sub">{t("recommendedSub")}</p>
            </div>
            <Link className="sec-link" href="/suche">
              {t("seeAll")}
            </Link>
          </div>
          <div className="grid bento">
            {catalog.recommended.map((listing) => (
              <OfferCard key={listing.id} listing={listing} locale={locale} />
            ))}
          </div>
        </section>

        <section className="section" id="neu">
          <div className="sec-head">
            <div>
              <h2 className="sec-title">{t("freshTitle")}</h2>
              <p className="sec-sub">{t("freshSub")}</p>
            </div>
            <a className="sec-link" href="#neu">
              {t("seeFresh")}
            </a>
          </div>
          <div className="fresh">
            {catalog.fresh.map((listing) => (
              <FreshCard key={listing.id} listing={listing} locale={locale} />
            ))}
          </div>
        </section>

        <section className="section" id="vertrauen">
          <div className="trust">
            {(["free", "grades", "direct", "world"] as const).map((id, index) => (
              <article key={id} className="shape-card">
                <span className="k">{String(index + 1).padStart(2, "0")}</span>
                <h3>{t(`usp.${id}.title`)}</h3>
                <p>{t(`usp.${id}.text`)}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section" id="inserieren">
          <div className="cta shape-card">
            <div>
              <span className="overline">{t("ctaKicker")}</span>
              <h2>{t("ctaTitle")}</h2>
              <p>{t("ctaText")}</p>
              <div className="cta-steps">
                {(["category", "basics", "condition", "price", "preview"] as const).map((step, index) => (
                  <span key={step}>
                    {index + 1} {t(`ctaSteps.${step}`)}
                  </span>
                ))}
              </div>
            </div>
            <div className="cta-actions">
              <Link className="btn btn-primary btn-lg shape-ctrl" href="/inserat">
                {t("ctaTitle")}
              </Link>
              <small>{t("ctaTime")}</small>
            </div>
          </div>
        </section>
      </div>
      <WaitlistForm />
    </>
  );
}
