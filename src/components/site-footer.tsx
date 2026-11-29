import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";

export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "footer" });

  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-grid">
          <div>
            <Link href="/" className="brand" aria-label={t("home")}>
              <Logo />
            </Link>
            <p className="ftr-lead">{t("blurb")}</p>
          </div>
          <div>
            <h2>{t("buy")}</h2>
            <ul>
              <li>
                <a href="#kategorien">{t("allCategories")}</a>
              </li>
              <li>
                <a href="#vertrauen">{t("conditions")}</a>
              </li>
              <li>
                <a href="#vertrauen">{t("buySafe")}</a>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t("sell")}</h2>
            <ul>
              <li>
                <Link href="/inserat">{t("list")}</Link>
              </li>
              <li>
                <button type="button" className="linkish">
                  {t("dealers")}
                  <span className="sr">, {t("soon")}</span>
                </button>
              </li>
              <li>
                <button type="button" className="linkish">
                  {t("shipping")}
                  <span className="sr">, {t("soon")}</span>
                </button>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t("about")}</h2>
            <ul>
              <li>
                <button type="button" className="linkish">
                  {t("aboutUs")}
                  <span className="sr">, {t("soon")}</span>
                </button>
              </li>
              <li>
                <button type="button" className="linkish">
                  {t("help")}
                  <span className="sr">, {t("soon")}</span>
                </button>
              </li>
              <li>
                <Link href="/beispiele">{t("samples")}</Link>
              </li>
              <li>
                <LanguageSwitch />
              </li>
            </ul>
          </div>
        </div>
        <div className="ftr-base">
          <span>
            {t("rights")} · {t("sample")}
          </span>
          <nav aria-label={t("legalNav")}>
            <Link href="/impressum">{t("imprint")}</Link>
            <Link href="/datenschutz">{t("privacy")}</Link>
            <Link href="/agb">{t("terms")}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
