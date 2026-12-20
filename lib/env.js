const rawApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const rawFallbackApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL_FALLBACK;
const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

if (!rawApiBaseUrl) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env.local and restart the dev server.",
  );
}

function normalizeApiBaseUrl(raw, envName) {
  const normalized = raw.replace(/\/+$/, "");
  const parsed = new URL(normalized);
  if (!/\/api\/v1$/.test(parsed.pathname)) {
    throw new Error(
      `${envName} must end with /api/v1 (received ${raw}). ` +
        "Every documented route is relative to that prefix.",
    );
  }
  return { url: normalized, parsed };
}

const primaryApiUrl = normalizeApiBaseUrl(rawApiBaseUrl, "NEXT_PUBLIC_API_BASE_URL");

export const API_BASE_URL = primaryApiUrl.url;

export const API_BASE_URLS = [API_BASE_URL];

if (rawFallbackApiBaseUrl && rawFallbackApiBaseUrl.trim()) {
  const fallbackApiUrl = normalizeApiBaseUrl(
    rawFallbackApiBaseUrl.trim(),
    "NEXT_PUBLIC_API_BASE_URL_FALLBACK",
  );
  if (!API_BASE_URLS.includes(fallbackApiUrl.url)) {
    API_BASE_URLS.push(fallbackApiUrl.url);
  }
}

const parsedApiUrl = primaryApiUrl.parsed;

if (!rawSiteUrl && process.env.NODE_ENV === "production") {
  throw new Error(
    "NEXT_PUBLIC_SITE_URL must be set for production builds (password-reset links, metadata, sitemap).",
  );
}

export const SITE_URL = (rawSiteUrl || "http://localhost:3000").replace(/\/+$/, "");

export const API_ORIGIN = parsedApiUrl.origin;
