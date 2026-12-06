/**
 * Footer-Zusatz und Hinweisleiste nur, solange der ausgelieferte Katalog
 * Beispielinserate ist. Ein echter Katalog schaltet beides von selbst ab.
 */
export function showSampleNotices(exampleCatalog: boolean) {
  return exampleCatalog;
}
