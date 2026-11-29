import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export async function SiteFooter({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "footer" });

  return (
    <footer className="border-t border-line-subtle py-8 text-sm text-ink-tertiary">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <p>{t("place")}</p>
        <nav className="flex flex-wrap gap-x-6 gap-y-4" aria-label={t("legalNav")}>
          <Link href="/impressum" className="text-ink-secondary no-underline hover:text-ink">
            {t("imprint")}
          </Link>
          <Link href="/datenschutz" className="text-ink-secondary no-underline hover:text-ink">
            {t("privacy")}
          </Link>
          <Link href="/agb" className="text-ink-secondary no-underline hover:text-ink">
            {t("terms")}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
