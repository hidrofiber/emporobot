// Apache's ErrorDocument always serves this file, including for /en/.
/* eslint-disable @next/next/no-html-link-for-pages */
export function BilingualNotFound() {
  return (
    <>
      <h1>Seite nicht gefunden</h1>
      <p>Dieser Pfad gehört nicht zum Marktplatz.</p>
      <h2 lang="en">Page not found</h2>
      <p lang="en">That path is not part of the marketplace.</p>
      <p className="mt-6">
        <a href="/de/">Zur Startseite</a>
        {" · "}
        <a href="/en/">Back to the homepage</a>
      </p>
    </>
  );
}
