import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { FooterRights } from "./footer-rights";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { UnavailableNote } from "./unavailable-note";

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
                <UnavailableNote label={t("dealers")} soon={t("soon")} />
              </li>
              <li>
                <UnavailableNote label={t("shipping")} soon={t("soon")} />
              </li>
            </ul>
          </div>
          <div>
            <h2>{t("about")}</h2>
            <ul>
              <li>
                <UnavailableNote label={t("aboutUs")} soon={t("soon")} />
              </li>
              <li>
                <UnavailableNote label={t("help")} soon={t("soon")} />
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
          <FooterRights rights={t("rights")} sample={t("sample")} />
          <nav aria-label={t("legalNav")}>
            <Link href="/impressum">{t("imprint")}</Link>
            <Link href="/kontakt">{t("contact")}</Link>
            <Link href="/datenschutz">{t("privacy")}</Link>
            <Link href="/agb">{t("terms")}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
