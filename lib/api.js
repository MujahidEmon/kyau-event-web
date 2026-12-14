import axios from "axios";
import { API_BASE_URL } from "./env";
import { ApiError, toApiError } from "./errors";
import { tokenStore } from "./token-store";

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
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

/**
 * Single-flight refresh. Two parallel refreshes with the same token make the
 * backend revoke the whole session family (409 refresh_token_reused), so every
 * caller must share one promise.
 */
export function refreshSession() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = tokenStore.getRefreshToken();
    if (!refreshToken) {
      throw new ApiError("You are not signed in.", {
        status: 401,
        code: "unauthenticated",
      });
    }

    try {
      const response = await api.post(
        "/auth/refresh",
        { refreshToken },
        { skipAuthRefresh: true },
      );
      const data = response.data?.data ?? {};
      tokenStore.applyRotation(refreshToken, {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      return data;
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 401 || apiError.status === 409) endSession();
      throw apiError;
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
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
