import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/site";

type AuthCopyKey =
  | "signInTitle"
  | "signInDescription"
  | "registerTitle"
  | "registerDescription"
  | "forgotTitle"
  | "forgotDescription"
  | "resetTitle"
  | "resetDescription";

export function createAuthPage(options: {
  path: string;
  titleKey: AuthCopyKey;
  descriptionKey: AuthCopyKey;
  Form: () => ReactNode;
}) {
  async function generateMetadata({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }): Promise<Metadata> {
    const { locale } = await params;
    if (!isLocale(locale)) return {};
    setRequestLocale(locale);
    const t = await getTranslations({ locale, namespace: "auth" });
    return pageMetadata({
      locale,
      title: t(options.titleKey),
      description: t(options.descriptionKey),
      path: options.path,
    });
  }

  async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    setRequestLocale(locale);
    const Form = options.Form;
    return (
      <main id="inhalt" className="wrap auth-page">
        <Form />
      </main>
    );
  }

  return { generateMetadata, Page };
}
