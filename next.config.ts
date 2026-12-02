import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Isolated local QA cannot share the user's running next dev lock/cache.
  distDir: process.env.DECPRO_AUDIT_DIST === "development" ? ".next-audit-dev" : ".next",
  poweredByHeader: false,
  devIndicators: false,
  productionBrowserSourceMaps: false,
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    ] }, ...["/acervo/escanear", "/eventos/:id/operacao"].map(source => ({ source, headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" }] })), { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "Service-Worker-Allowed", value: "/" }, { key: "Content-Type", value: "application/javascript; charset=utf-8" }] }];
  },
};

export default nextConfig;
