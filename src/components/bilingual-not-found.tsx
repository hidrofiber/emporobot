// Apache serves this one file for every unknown path. Plain anchors, as on the
// entry page, so both locales keep the Pages base path.
import { localeHref } from "@/lib/locale-preference";

export function BilingualNotFound() {
  return (
    <>
      <h1>Seite nicht gefunden</h1>
      <p>Dieser Pfad gehört nicht zum Marktplatz.</p>
      <h2 lang="en">Page not found</h2>
      <p lang="en">That path is not part of the marketplace.</p>
      <p className="mt-6">
        <a href={localeHref("de")}>Zur Startseite</a>
        {" · "}
        <a href={localeHref("en")}>Back to the homepage</a>
      </p>
    </>
  );
}
