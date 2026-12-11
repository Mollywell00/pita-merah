import type { NextConfig } from "next";

/**
 * Security headers for every route. No full CSP for scripts: Next.js uses inline scripts, and a
 * nonce per request does not work with static and partially prerendered pages. This CSP only
 * blocks framing (clickjacking), plugins, and a changed <base> or form target.
 */
export const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
  // For old browsers that do not know frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // HTTPS only, for 2 years. Browsers ignore it on plain HTTP (localhost).
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  // No "X-Powered-By: Next.js": it tells which framework runs the site.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Pages read data/processed/ with fs at render time (lib/data.ts), also during ISR.
  outputFileTracingIncludes: {
    "/*": ["./data/processed/**/*.json"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
