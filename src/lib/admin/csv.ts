const FORMULA = /^\s*[=+\-@\t\r]/;

/** Zelle für CSV. Formelzeichen werden entschärft, Anführungszeichen verdoppelt. */
export function csvCell(value: string): string {
  let text = value.replaceAll("\0", "");
  if (FORMULA.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

/** UTF-8 mit BOM, damit Tabellenprogramme die Umlaute lesen. Zeilen mit CRLF. */
export function toCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((row) => row.map((cell) => csvCell(cell)).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
