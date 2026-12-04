import localFont from "next/font/local";

/**
 * Latin-ext and the cuts that are not in the first viewport stay unpreloaded.
 * The hero uses Unbounded 500, display headings use 700, body copy uses
 * Manrope 400 and labels use 600. Those four latin files are the only preloads.
 * Each file is listed once. A shared font-family name keeps the other weights
 * in the same family, so 400 still resolves when only 500 and 700 are preloaded.
 * Umlauts äöüß are already in the latin range.
 * The next/font extractor only sees string literals, so the ranges stay inline.
 */

export const displayFontExt = localFont({
  src: [
    { path: "../fonts/unbounded-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/unbounded-latin-ext-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/unbounded-latin-ext-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/unbounded-latin-ext-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-display-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

export const displayFontRest = localFont({
  src: [
    { path: "../fonts/unbounded-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/unbounded-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-display-rest",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "Emporobot Unbounded" },
    { prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  ],
});

export const displayFont = localFont({
  src: [
    { path: "../fonts/unbounded-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/unbounded-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-display-next",
  display: "swap",
  preload: true,
  adjustFontFallback: "Arial",
  declarations: [
    { prop: "font-family", value: "Emporobot Unbounded" },
    { prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  ],
});

export const bodyFontExt = localFont({
  src: [
    { path: "../fonts/manrope-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/manrope-latin-ext-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/manrope-latin-ext-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/manrope-latin-ext-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/manrope-latin-ext-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-body-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

export const bodyFontRest = localFont({
  src: [
    { path: "../fonts/manrope-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/manrope-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/manrope-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-body-rest",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "Emporobot Manrope" },
    { prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  ],
});

export const bodyFont = localFont({
  src: [
    { path: "../fonts/manrope-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/manrope-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-body-next",
  display: "swap",
  preload: true,
  adjustFontFallback: "Arial",
  declarations: [
    { prop: "font-family", value: "Emporobot Manrope" },
    { prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" },
  ],
});

export const monoFontExt = localFont({
  src: [
    { path: "../fonts/geist-mono-latin-ext-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/geist-mono-latin-ext-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/geist-mono-latin-ext-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mono-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

export const monoFont = localFont({
  src: [
    { path: "../fonts/geist-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/geist-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/geist-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mono-next",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});

export const fontVariables = [
  displayFontExt.variable,
  displayFontRest.variable,
  displayFont.variable,
  bodyFontExt.variable,
  bodyFontRest.variable,
  bodyFont.variable,
  monoFontExt.variable,
  monoFont.variable,
].join(" ");
