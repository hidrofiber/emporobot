import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <main id="inhalt" data-not-found="" className="legal">
      <div className="wrap">
        <h1>{t("title")}</h1>
        <p>{t("text")}</p>
        <p className="mt-6">
          <Link href="/">{t("home")}</Link>
        </p>
      </div>
    </main>
  );
}
