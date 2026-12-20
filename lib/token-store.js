export const REFRESH_TOKEN_KEY = "kyau.refreshToken";

let accessToken = null;
let epoch = 0;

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
  getEpoch() {
    return epoch;
  },
  hasSession() {
    return Boolean(accessToken || readRefreshToken());
  },
  setTokens({ accessToken: nextAccessToken, refreshToken: nextRefreshToken } = {}) {
    if (nextAccessToken !== undefined) accessToken = nextAccessToken;
    if (nextRefreshToken !== undefined) writeRefreshToken(nextRefreshToken);
  },
  /**
   * Persist a rotated refresh token only if the used token is still current and
   * no logout/session clear happened since the refresh started. A refresh that
   * resolves after another tab rotated or after sign-out must never resurrect
   * the session.
   */
  applyRotation(usedRefreshToken, { accessToken: nextAccessToken, refreshToken: nextRefreshToken }, expectedEpoch = epoch) {
    if (expectedEpoch !== epoch) return false;
    if (nextAccessToken !== undefined) accessToken = nextAccessToken;
    const current = readRefreshToken();
    if (nextRefreshToken !== undefined && (current === usedRefreshToken || current === null)) {
      writeRefreshToken(nextRefreshToken);
      return true;
    }
    return false;
  },
  /**
   * Mark the session as signing out: bump the epoch so in-flight refreshes are
   * ignored and remove the refresh token immediately, while keeping the access
   * token briefly for the logout request.
   */
  beginLogout() {
    const snapshot = { refreshToken: readRefreshToken() };
    epoch += 1;
    writeRefreshToken(null);
    return snapshot;
  },
  clear() {
    epoch += 1;
    accessToken = null;
    writeRefreshToken(null);
  },
};
