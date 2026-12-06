import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalArticle } from "@/components/legal-article";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { NOINDEX_ROBOTS, isPagesExport } from "@/lib/indexing";
import { DRAFT_NOTICE, LEGAL_DRAFT, LEGAL_ROBOTS, readLegalMarkdown, type LegalSlug } from "@/lib/legal/content";
import type { LegalLink } from "@/lib/legal/render";
import { pageMetadata } from "@/lib/site";

const COPY = {
  impressum: { title: "imprintTitle", description: "imprintDescription", path: "/impressum" },
  datenschutz: { title: "privacyTitle", description: "privacyDescription", path: "/datenschutz" },
  agb: { title: "termsTitle", description: "termsDescription", path: "/agb" },
} as const;

const linkClass = "text-accent-text underline";

const renderLink: LegalLink = (href, children: ReactNode) => {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link href={href} className={linkClass}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={linkClass}>
      {children}
    </a>
  );
};

export function createLegalPage(slug: LegalSlug) {
  const copy = COPY[slug];

  async function generateMetadata({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }): Promise<Metadata> {
    const { locale } = await params;
    if (!isLocale(locale)) return {};
    setRequestLocale(locale);
    const t = await getTranslations({ locale, namespace: "legal" });
    return {
      ...pageMetadata({
        locale,
        title: t(copy.title),
        description: t(copy.description),
        path: copy.path,
      }),
      robots: isPagesExport() ? NOINDEX_ROBOTS : LEGAL_ROBOTS,
    };
  }

  async function LegalPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    setRequestLocale(locale);
    const t = await getTranslations({ locale, namespace: "legal" });

    return (
      <main id="inhalt" className="legal min-w-0 max-w-full">
        <div className="wrap min-w-0">
          <LegalArticle
            markdown={readLegalMarkdown(locale, slug)}
            draftNotice={LEGAL_DRAFT ? DRAFT_NOTICE[locale] : undefined}
            renderLink={renderLink}
            locale={locale}
          />
          <p className="mt-10">
            <Link href="/" className={linkClass}>
              {t("back")}
            </Link>
          </p>
        </div>
      </main>
    );
  }

  return { generateMetadata, LegalPage };
}
