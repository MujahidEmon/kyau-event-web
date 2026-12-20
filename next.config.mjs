const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!apiBaseUrl) {
  throw new Error(
    "[kyau-event-web] NEXT_PUBLIC_API_BASE_URL must be set before `next dev` / `next build`. " +
      "It is inlined into the client bundle at build time; a missing value ships a broken API client.",
  );
}

let apiOrigin;
try {
  apiOrigin = new URL(apiBaseUrl).origin;
} catch {
  throw new Error(
    `[kyau-event-web] NEXT_PUBLIC_API_BASE_URL is not a valid absolute URL: ${apiBaseUrl}`,
  );
}

const apiOrigins = [apiOrigin];
const fallbackApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL_FALLBACK;
if (fallbackApiBaseUrl && fallbackApiBaseUrl.trim()) {
  try {
    const fallbackOrigin = new URL(fallbackApiBaseUrl).origin;
    if (!apiOrigins.includes(fallbackOrigin)) apiOrigins.push(fallbackOrigin);
  } catch {
    throw new Error(
      `[kyau-event-web] NEXT_PUBLIC_API_BASE_URL_FALLBACK is not a valid absolute URL: ${fallbackApiBaseUrl}`,
    );
  }
}

const isProduction = process.env.NODE_ENV === "production";

const scriptSrc = isProduction
  ? "script-src 'self' 'unsafe-inline'"
  : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";

const connectSrc = isProduction
  ? `connect-src 'self' ${apiOrigins.join(" ")}`
  : `connect-src 'self' ${apiOrigins.join(" ")} ws://localhost:* http://localhost:*`;

const csp = [
  "default-src 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.cloudinary.com",
  "font-src 'self' data:",
  connectSrc,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // html5-qrcode needs the camera on the scanner screen.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

if (isProduction) {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // The floating tab bar owns the bottom edge; the dev indicator would sit on
  // top of the Home tab.
  devIndicators: false,
  async redirects() {
    return [
      { source: "/", destination: "/login", permanent: false },
      { source: "/discover", destination: "/dashboard", permanent: false },
      { source: "/discover/:path*", destination: "/dashboard", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
