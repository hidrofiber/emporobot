import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <main id="inhalt" data-not-found="" className="py-16 pb-24">
      <div className="wrap">
        <h1 className="font-display text-3xl font-semibold tracking-display">{t("title")}</h1>
        <p className="mt-4 max-w-narrow text-ink-secondary">{t("text")}</p>
        <p className="mt-6">
          <Link href="/" className="text-accent underline">
            {t("home")}
          </Link>
        </p>
      </div>
    </main>
  );
}
