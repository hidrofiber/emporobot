function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Gezeichnetes SVG ohne Kamera-Metadaten. Farben aus den Tokens. */
export function placeholderSvg(title: string, variant: number) {
  const safe = escapeXml(title);
  const shapes = [
    `<circle cx="320" cy="196" r="${52 + (variant % 4) * 8}" fill="none" stroke="#c4a574" stroke-width="8"/>`,
    `<rect x="246" y="132" width="148" height="128" fill="none" stroke="#c4a574" stroke-width="8"/>`,
    `<path d="M236 250 L320 124 L404 250 Z" fill="none" stroke="#c4a574" stroke-width="8"/>`,
  ];
  const shape = shapes[variant % shapes.length] ?? shapes[0];
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
  <title>${safe}</title>
  <rect width="640" height="480" fill="#161513"/>
  <rect x="32" y="32" width="576" height="416" fill="none" stroke="#a8b38a" stroke-width="4"/>
  ${shape}
  <text x="320" y="360" text-anchor="middle" fill="#f3f0e8" font-family="sans-serif" font-size="26">${safe}</text>
</svg>
`;
}
