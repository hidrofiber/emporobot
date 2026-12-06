/**
 * Beispielkatalog: der Hinweis bleibt auch im Live-Export.
 * Ein echter Katalog zeigt ihn ohne Live-Anbindung und auf /beispiele.
 */
export function showFooterSampleMark(live: boolean, pathname: string, exampleCatalog = false) {
  if (exampleCatalog) return true;
  if (!live) return true;
  const path = pathname.split(/[?#]/)[0] ?? "";
  return path.split("/").includes("beispiele");
}