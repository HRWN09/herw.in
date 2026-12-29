import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

// What pages may load: only this site's own files. Pages are built ahead of time, so they can't carry
// a one-time code for inline scripts, which is why those are allowed.
const contentPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'", // the KadalCast page shows its phone version in a frame
].join("; ");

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
  // The image resizer only takes pictures the site itself uses.
  images: { localPatterns: [{ pathname: "/_next/static/**", search: "" }] },
  // One address for the site: Vercel's spare one leads to the real one.
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "herw-in.vercel.app" }], destination: "https://www.herw.in/:path*", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        ],
      },
      // Browsers show PDFs with a viewer of their own, which this policy can block.
      { source: "/((?!.*\\.pdf$).*)", headers: [{ key: "Content-Security-Policy", value: contentPolicy }] },
    ];
  },
};

export default nextConfig;
