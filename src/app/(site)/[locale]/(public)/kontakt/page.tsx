import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ContactForm } from "@/components/contact-form";
import { isLocale } from "@/i18n/routing";
import { pageMetadata } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  setRequestLocale(locale);
  return pageMetadata({
    locale,
    title: locale === "de" ? "Kontakt" : "Contact",
    description:
      locale === "de"
        ? "Nachricht an support@emporobot.com über das eigene E-Mail-Programm. Es wird nichts gespeichert."
        : "Message to support@emporobot.com through your own email program. Nothing is stored.",
    path: "/kontakt",
  });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  return (
    <main id="inhalt" className="wrap min-w-0" style={{ paddingTop: "var(--space-6)", paddingBottom: "var(--space-16)" }}>
      <ContactForm locale={locale} />
    </main>
  );
}
