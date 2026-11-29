import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

function optionalPath(value: string | undefined) {
  const trimmed = value?.trim().replace(/\/$/, "") ?? "";
  if (!trimmed || trimmed === "/") return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

const basePath = optionalPath(process.env.NEXT_PUBLIC_BASE_PATH);
const assetPrefix = optionalPath(process.env.NEXT_PUBLIC_ASSET_PREFIX) || basePath;

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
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
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
