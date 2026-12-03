import { routing } from "@/i18n/routing";
import { localeHref, rootFallbackLocale } from "@/lib/locale-preference";

const labels = {
  de: "Deutsch",
  en: "English",
} as const;

export default function EntryPage() {
  return (
    <main id="inhalt" className="wrap entry">
      <p className="font-display text-lg tracking-display text-accent-text">Emporobot</p>
      <h1>Der Marktplatz für Roboter.</h1>
      <p>The marketplace for robots.</p>
      <nav aria-label="Sprache / Language" className="entry-nav">
        {routing.locales.map((locale) => (
          <a key={locale} href={localeHref(locale)} hrefLang={locale} lang={locale} className="btn btn-ghost shape-ctrl">
            {labels[locale]}
          </a>
        ))}
      </nav>
      <noscript>
        <meta httpEquiv="refresh" content={`0; url=${localeHref(rootFallbackLocale)}`} />
      </noscript>
    </main>
  );
}
