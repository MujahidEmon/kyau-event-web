const rawApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

if (!rawApiBaseUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env.local and restart the dev server.",
  );
}

export const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, "");

const parsedApiUrl = new URL(API_BASE_URL);
if (!/\/api\/v1$/.test(parsedApiUrl.pathname)) {
  throw new Error(
    `NEXT_PUBLIC_API_BASE_URL must end with /api/v1 (received ${rawApiBaseUrl}). ` +
      "Every documented route is relative to that prefix.",
  );
}

export const SITE_URL = (rawSiteUrl || "http://localhost:3000").replace(/\/+$/, "");

export const API_ORIGIN = parsedApiUrl.origin;
