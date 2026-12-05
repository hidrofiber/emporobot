import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { FooterRights } from "./footer-rights";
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
                <Link href="/#kategorien">{t("allCategories")}</Link>
              </li>
              <li>
                <Link href="/#vertrauen">{t("conditions")}</Link>
              </li>
              <li>
                <Link href="/#vertrauen">{t("buySafe")}</Link>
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
                <Link href="/fuer-haendler">{t("dealers")}</Link>
              </li>
              <li>
                <Link href="/versand-und-zoll">{t("shipping")}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>{t("about")}</h2>
            <ul>
              <li>
                <Link href="/ueber-uns">{t("aboutUs")}</Link>
              </li>
              <li>
                <Link href="/hilfe">{t("help")}</Link>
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
            <Link href="/datenschutz">{t("privacy")}</Link>
            <Link href="/agb">{t("terms")}</Link>
            <Link href="/kontakt">{t("contact")}</Link>
            <Link href="/kontakt/?betreff=dsa">{t("report")}</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
