export const REFRESH_TOKEN_KEY = "kyau.refreshToken";

let accessToken = null;

function readRefreshToken() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeRefreshToken(token) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(REFRESH_TOKEN_KEY, token);
    else window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Storage can be unavailable (private mode, quota). The session then lives
    // only until reload; never crash the app over it.
  }
}

export const tokenStore = {
  getAccessToken() {
    return accessToken;
  },
  getRefreshToken() {
    return readRefreshToken();
  },
  hasSession() {
    return Boolean(accessToken || readRefreshToken());
  },
  setTokens({ accessToken: nextAccessToken, refreshToken: nextRefreshToken } = {}) {
    if (nextAccessToken !== undefined) accessToken = nextAccessToken;
    if (nextRefreshToken !== undefined) writeRefreshToken(nextRefreshToken);
  },
  /**
   * Persist a rotated refresh token only if `usedRefreshToken` is still the
   * stored one. A refresh that resolves after another tab/page already rotated
   * the token must not overwrite the newer value: presenting a superseded token
   * makes the backend revoke the whole session family (409 refresh_token_reused).
   */
  applyRotation(usedRefreshToken, { accessToken: nextAccessToken, refreshToken: nextRefreshToken }) {
    if (nextAccessToken !== undefined) accessToken = nextAccessToken;
    const current = readRefreshToken();
    if (nextRefreshToken !== undefined && (current === usedRefreshToken || current === null)) {
      writeRefreshToken(nextRefreshToken);
      return true;
    }
    return false;
  },
  clear() {
    accessToken = null;
    writeRefreshToken(null);
  },
};
