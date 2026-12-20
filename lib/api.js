import axios from "axios";
import { API_BASE_URL, API_BASE_URLS } from "./env";
import { ApiError, toApiError } from "./errors";
import { tokenStore } from "./token-store";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

let activeBaseUrl = API_BASE_URL;
let baseUrlPromise = null;

async function isKyauApi(baseUrl) {
  try {
    const response = await fetch(`${baseUrl}/health`, {
      method: "GET",
      cache: "no-store",
    });
    if (!response.ok) return false;
    const body = await response.json().catch(() => null);
    return (
      body?.message === "Service is healthy" &&
      body?.data?.status === "ok" &&
      typeof body?.data?.timestamp === "string"
    );
  } catch {
    return false;
  }
}

async function resolveActiveBaseUrl() {
  if (API_BASE_URLS.length < 2 || typeof window === "undefined") return activeBaseUrl;
  for (const baseUrl of API_BASE_URLS) {
    if (await isKyauApi(baseUrl)) {
      activeBaseUrl = baseUrl;
      api.defaults.baseURL = baseUrl;
      return baseUrl;
    }
  }
  return activeBaseUrl;
}

function ensureBaseUrl() {
  if (!baseUrlPromise) baseUrlPromise = resolveActiveBaseUrl();
  return baseUrlPromise;
}

api.interceptors.request.use(async (config) => {
  if (!config.__fallbackTried) {
    config.baseURL = await ensureBaseUrl();
  }
  const accessToken = tokenStore.getAccessToken();
  if (accessToken) config.headers.set("Authorization", `Bearer ${accessToken}`);
  return config;
});

let refreshPromise = null;
let sessionExpiredHandler = null;

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

function endSession() {
  tokenStore.clear();
  if (sessionExpiredHandler) sessionExpiredHandler();
}

function withRefreshLock(task) {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("kyau-auth-refresh", task);
  }
  return Promise.resolve().then(task);
}

async function rotateWithToken(refreshToken) {
  const epoch = tokenStore.getEpoch();
  const response = await api.post(
    "/auth/refresh",
    { refreshToken },
    { skipAuthRefresh: true },
  );
  const data = response.data?.data ?? {};
  tokenStore.applyRotation(
    refreshToken,
    {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    },
    epoch,
  );
  return data;
}

/**
 * Single-flight refresh. Two parallel refreshes with the same token make the
 * backend revoke the whole session family (409 refresh_token_reused), so every
 * caller must share one promise. A cross-tab Web Lock serializes rotation
 * between tabs; on a 409 we retry once with the newest stored token.
 */
export function refreshSession() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = withRefreshLock(async () => {
    const refreshToken = tokenStore.getRefreshToken();
    if (!refreshToken) {
      throw new ApiError("You are not signed in.", {
        status: 401,
        code: "unauthenticated",
      });
    }

    try {
      return await rotateWithToken(refreshToken);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 409) {
        const latest = tokenStore.getRefreshToken();
        if (latest && latest !== refreshToken) {
          try {
            return await rotateWithToken(latest);
          } catch (retryError) {
            const retryApiError = toApiError(retryError);
            if (retryApiError.status === 401 || retryApiError.status === 409) endSession();
            throw retryApiError;
          }
        }
      }
      if (apiError.status === 401 || apiError.status === 409) endSession();
      throw apiError;
    }
  }).finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

function nextFallbackBaseUrl(currentBaseUrl) {
  if (API_BASE_URLS.length < 2) return null;
  const index = API_BASE_URLS.indexOf(currentBaseUrl);
  const nextIndex = index === -1 ? 0 : (index + 1) % API_BASE_URLS.length;
  const nextBaseUrl = API_BASE_URLS[nextIndex];
  return nextBaseUrl === currentBaseUrl ? null : nextBaseUrl;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;

    if (!error.response && config && !config.__fallbackTried) {
      const fallbackBaseUrl = nextFallbackBaseUrl(config.baseURL);
      if (fallbackBaseUrl) {
        config.__fallbackTried = true;
        config.baseURL = fallbackBaseUrl;
        activeBaseUrl = fallbackBaseUrl;
        api.defaults.baseURL = fallbackBaseUrl;
        const response = await api.request(config);
        return response;
      }
    }

    const status = error.response?.status;
    const sentAccessToken = Boolean(tokenStore.getAccessToken());

    if (status !== 401 || !config || config.skipAuthRefresh || config.__retried || !sentAccessToken) {
      throw toApiError(error);
    }

    try {
      await refreshSession();
    } catch {
      throw toApiError(error);
    }

    config.__retried = true;
    return api.request(config);
  },
);
