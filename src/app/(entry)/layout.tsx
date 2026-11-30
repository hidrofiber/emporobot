import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ThemeBoot } from "@/components/theme-boot";
import { ThemeSync } from "@/components/theme-sync";
import { fontVariables } from "@/lib/fonts";
import { localeRedirectScript } from "@/lib/locale-preference";
import { CANONICAL_ORIGIN, canonicalUrl, getOrigin, socialImageUrls } from "@/lib/site";
import "../globals.css";

export const viewport: Viewport = {
  colorScheme: "dark light",
};

const claim = "Roboter kaufen und verkaufen. Neu und gebraucht. Weltweit, direkt zwischen Käufern und Verkäufern.";
const images = socialImageUrls();

export const metadata: Metadata = {
  metadataBase: new URL(getOrigin()),
  applicationName: "Emporobot",
  title: "Emporobot",
  description: claim,
  openGraph: {
    siteName: "Emporobot",
    type: "website",
    description: claim,
    images: [{ url: images.openGraph, width: 1200, height: 630, alt: "Emporobot" }],
  },
  twitter: { card: "summary_large_image", images: [images.twitter] },
  robots: { index: true, follow: true },
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/`,
    languages: {
      de: canonicalUrl("de"),
      en: canonicalUrl("en"),
      "x-default": canonicalUrl("de"),
    },
  },
};

export default function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" suppressHydrationWarning className={`${fontVariables} h-full antialiased`}>
      <head>
        <meta name="theme-color" content="" />
        <ThemeBoot />
      </head>
      <body className="min-h-full">
        <ThemeSync />
        <div className="bg-noise" aria-hidden="true" />
        <div className="page-bg">
          <script dangerouslySetInnerHTML={{ __html: localeRedirectScript() }} />
          {children}
        </div>
      </body>
    </html>
  );
}
