import { beforeEach, describe, expect, it, vi } from "vitest";

function createStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

const storage = createStorage();
vi.stubGlobal("window", { localStorage: storage });

const { tokenStore } = await import("@/lib/token-store");

describe("tokenStore", () => {
  beforeEach(() => {
    storage.removeItem("kyau.refreshToken");
    tokenStore.clear();
  });

  it("stores the access token in memory and the refresh token in storage", () => {
    tokenStore.setTokens({ accessToken: "access-1", refreshToken: "refresh-1" });
    expect(tokenStore.getAccessToken()).toBe("access-1");
    expect(tokenStore.getRefreshToken()).toBe("refresh-1");
    expect(storage.getItem("kyau.refreshToken")).toBe("refresh-1");
    expect(tokenStore.hasSession()).toBe(true);
  });

  it("persists a rotation when the used token is still current", () => {
    tokenStore.setTokens({ accessToken: "access-1", refreshToken: "refresh-1" });
    const applied = tokenStore.applyRotation("refresh-1", {
      accessToken: "access-2",
      refreshToken: "refresh-2",
    });

    expect(applied).toBe(true);
    expect(tokenStore.getRefreshToken()).toBe("refresh-2");
    expect(tokenStore.getAccessToken()).toBe("access-2");
  });

  it("refuses a stale rotation so the session family is not revoked", () => {
    tokenStore.setTokens({ accessToken: "access-2", refreshToken: "refresh-2" });
    const applied = tokenStore.applyRotation("refresh-1", {
      accessToken: "access-3",
      refreshToken: "refresh-3",
    });

    expect(applied).toBe(false);
    expect(tokenStore.getRefreshToken()).toBe("refresh-2");
  });

  it("adopts a rotation when storage is empty (first load)", () => {
    const applied = tokenStore.applyRotation("refresh-1", {
      accessToken: "access-9",
      refreshToken: "refresh-9",
    });

    expect(applied).toBe(true);
    expect(tokenStore.getRefreshToken()).toBe("refresh-9");
  });

  it("clears both halves of the session", () => {
    tokenStore.setTokens({ accessToken: "access-1", refreshToken: "refresh-1" });
    tokenStore.clear();
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(tokenStore.getRefreshToken()).toBeNull();
    expect(tokenStore.hasSession()).toBe(false);
  });

  it("ignores a rotation that resolves after sign-out starts", () => {
    tokenStore.setTokens({ accessToken: "access-1", refreshToken: "refresh-1" });
    const epoch = tokenStore.getEpoch();
    const { refreshToken } = tokenStore.beginLogout();
    expect(refreshToken).toBe("refresh-1");
    expect(tokenStore.getRefreshToken()).toBeNull();

    const applied = tokenStore.applyRotation(
      "refresh-1",
      { accessToken: "access-2", refreshToken: "refresh-2" },
      epoch,
    );
    expect(applied).toBe(false);
    expect(tokenStore.getRefreshToken()).toBeNull();
    expect(tokenStore.getAccessToken()).toBe("access-1");
  });
});
