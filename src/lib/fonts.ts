import localFont from "next/font/local";

const latin = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const latinExt = "U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

function faces(family: "unbounded" | "manrope" | "geist-mono", weights: string[]) {
  return weights.flatMap((weight) => [
    {
      path: `../fonts/${family}-latin-ext-${weight}-normal.woff2`,
      weight,
      style: "normal" as const,
      unicodeRange: latinExt,
    },
    {
      path: `../fonts/${family}-latin-${weight}-normal.woff2`,
      weight,
      style: "normal" as const,
      unicodeRange: latin,
    },
  ]);
}

export const displayFont = localFont({
  src: faces("unbounded", ["400", "500", "600", "700"]),
  variable: "--font-display-next",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const bodyFont = localFont({
  src: faces("manrope", ["400", "500", "600", "700", "800"]),
  variable: "--font-body-next",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const monoFont = localFont({
  src: faces("geist-mono", ["400", "500", "600"]),
  variable: "--font-mono-next",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const fontVariables = `${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`;
