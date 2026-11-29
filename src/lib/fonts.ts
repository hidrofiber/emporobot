import localFont from "next/font/local";

export const displayFont = localFont({
  src: [
    { path: "../fonts/unbounded-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/unbounded-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/unbounded-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/unbounded-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-display-next",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const bodyFont = localFont({
  src: [
    { path: "../fonts/manrope-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/manrope-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/manrope-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/manrope-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/manrope-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-body-next",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const monoFont = localFont({
  src: [
    { path: "../fonts/geist-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/geist-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/geist-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-mono-next",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const fontVariables = `${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`;
