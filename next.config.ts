import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

function optionalPath(value: string | undefined) {
  const trimmed = value?.trim().replace(/\/$/, "") ?? "";
  if (!trimmed || trimmed === "/") return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

const basePath = optionalPath(process.env.NEXT_PUBLIC_BASE_PATH);
const assetPrefix = optionalPath(process.env.NEXT_PUBLIC_ASSET_PREFIX) || basePath;
const analyticsEnabled =
  process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "1" && Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());

const exportDir = process.env.NEXT_EXPORT_DIR?.trim();

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  ...(exportDir ? { distDir: exportDir } : {}),
  experimental: {
    globalNotFound: true,
  },
  images: { unoptimized: true },
  ...(basePath ? { basePath } : {}),
  ...(assetPrefix ? { assetPrefix } : {}),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    // Ohne Flag darf der Beacon nicht im Export liegen. Der Alias gilt nur für diesen Build.
    ...(analyticsEnabled ? {} : { resolveAlias: { "@/components/analytics-gate": "./src/components/analytics-gate-off.tsx" } }),
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
