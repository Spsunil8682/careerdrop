import type { NextConfig } from "next";

// Keep Next config self-contained: its TypeScript loader emits this file as ESM, where Node
// cannot resolve extensionless imports from application TypeScript modules.
const SPECIAL_CATEGORY_ROUTES: Record<string, string> = {
  internships: "/internships",
  "fresher-jobs": "/fresher-jobs",
};

const isDev = process.env.NODE_ENV !== "production";

/**
 * Security headers. The script policy keeps 'unsafe-inline' because a per-request nonce would make
 * every page fully dynamic and defeat caching; the rest of the policy (no framing, no plugins,
 * same-origin forms and connections) still applies. Tighten it if you move to nonce-based rendering.
 */
const buildCsp = (formAction: string) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  `form-action ${formAction}`,
  "object-src 'none'",
].join("; ");
const csp = buildCsp("'self'");
// The OAuth consent form answers with a redirect back to ChatGPT, which form-action also governs.
const oauthCsp = buildCsp("'self' https://chatgpt.com");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        // Keep Publisher, authentication and admin requests on their original host.
        source: "/:path((?!(?:api|admin|oauth|\\.well-known|_next)(?:/|$)).*)",
        has: [{ type: "host", value: "careerdrop\\.netlify\\.app" }],
        destination: "https://www.careerdrop.in/:path",
        permanent: true,
      },
      ...Object.entries(SPECIAL_CATEGORY_ROUTES).map(([slug, destination]) => ({
        source: `/jobs/category/${slug}`,
        destination,
        permanent: true as const,
      })),
    ];
  },

  async headers() {
    return [
      {
        source: "/:path((?!oauth/authorize$).*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        source: "/oauth/authorize",
        headers: [
          { key: "Content-Security-Policy", value: oauthCsp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        // Admin and API responses must never be cached or indexed.
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
