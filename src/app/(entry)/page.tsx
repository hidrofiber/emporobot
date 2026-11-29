import { routing } from "@/i18n/routing";
import { localeHref } from "@/lib/locale-preference";

const labels = {
  de: "Deutsch",
  en: "English",
} as const;

export default function EntryPage() {
  return (
    <main id="inhalt" className="wrap flex min-h-screen flex-col justify-center py-16">
      <p className="font-display text-lg tracking-tight text-accent">Emporobot</p>
      <h1 className="mt-4 max-w-xl font-display text-4xl font-semibold tracking-display">
        Der Marktplatz für Roboter.
      </h1>
      <p className="mt-3 max-w-xl text-ink-secondary">The marketplace for robots.</p>
      <nav aria-label="Sprache / Language" className="mt-8 flex flex-col gap-3 sm:flex-row">
        {routing.locales.map((locale) => (
          <a
            key={locale}
            href={localeHref(locale)}
            hrefLang={locale}
            lang={locale}
            className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-6 font-display font-medium text-ink no-underline hover:border-accent hover:bg-accent-muted"
          >
            {labels[locale]}
          </a>
        ))}
      </nav>
      <noscript>
        <meta httpEquiv="refresh" content={`0; url=${localeHref(routing.defaultLocale)}`} />
      </noscript>
    </main>
  );
}
