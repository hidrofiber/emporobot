import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ThemeBoot } from "@/components/theme-boot";
import { ThemeSync } from "@/components/theme-sync";
import { fontVariables } from "@/lib/fonts";
import { localeRedirectScript } from "@/lib/locale-preference";
import { entryMetadata } from "@/lib/site";
import "../globals.css";

export const viewport: Viewport = {
  colorScheme: "dark light",
};

export const metadata: Metadata = entryMetadata();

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
