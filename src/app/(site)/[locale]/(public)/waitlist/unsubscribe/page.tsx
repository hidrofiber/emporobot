import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { WaitlistAction } from "@/components/waitlist-action";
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
  return {
    ...pageMetadata({
      locale,
      title: locale === "de" ? "Von der Warteliste abmelden" : "Leave the waitlist",
      description:
        locale === "de"
          ? "Abmeldelink der Warteliste. Die Seite wird nicht indexiert."
          : "Waitlist unsubscribe link. This page is not indexed.",
      path: "/waitlist/unsubscribe",
    }),
    robots: { index: false, follow: false },
  };
}

export default async function WaitlistUnsubscribePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);

  return (
    <main id="inhalt" className="wrap min-w-0" style={{ paddingTop: "var(--space-6)", paddingBottom: "var(--space-16)" }}>
      <WaitlistAction kind="unsubscribe" />
    </main>
  );
}
