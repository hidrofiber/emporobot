import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export default async function NotFound() {
  const t = await getTranslations({ locale: routing.defaultLocale, namespace: "notFound" });

  return (
    <main id="main" className="page section">
      <h1 className="font-display text-4xl tracking-tight">{t("title")}</h1>
      <p className="mt-4 max-w-xl text-muted-foreground">{t("text")}</p>
      <Link href="/" className="mt-8 inline-flex h-12 items-center text-accent underline decoration-1 underline-offset-[0.18em] hover:text-accent-hover">
        {t("home")}
      </Link>
    </main>
  );
}
