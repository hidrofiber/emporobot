import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { fontVariables } from "@/lib/fonts";
import { localeRedirectScript } from "@/lib/locale-preference";
import { getIconHref, getOrigin } from "@/lib/site";
import "../globals.css";

export const viewport: Viewport = {
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(getOrigin()),
  title: "Emporobot",
  description: "Der Marktplatz für Roboter. The marketplace for robots.",
  icons: { icon: getIconHref() },
  robots: { index: true, follow: true },
};

export default function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" data-theme="dark" className={`${fontVariables} dark h-full antialiased`}>
      <head>
        <meta name="theme-color" content="var(--color-bg-base)" />
      </head>
      <body className="min-h-full">
        <script dangerouslySetInnerHTML={{ __html: localeRedirectScript() }} />
        {children}
      </body>
    </html>
  );
}
