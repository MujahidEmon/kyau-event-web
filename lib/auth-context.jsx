"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { refreshSession, setSessionExpiredHandler } from "./api";
import { getMe, login as loginRequest, logout as logoutRequest } from "./api/auth";
import { toApiError } from "./errors";
import {
  hasPermission,
  isManagementOnlyAccount,
  isParticipantPermission,
} from "./permissions";
import { tokenStore, REFRESH_TOKEN_KEY } from "./token-store";

const EMPTY_PERMISSIONS = [];

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState({ status: "loading", me: null });

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      if (!tokenStore.getRefreshToken()) {
        if (!cancelled) setState({ status: "anonymous", me: null });
        return;
      }

      try {
        await refreshSession();
        const me = await getMe();
        if (!cancelled) setState({ status: "authenticated", me });
      } catch (error) {
        // A transient failure (network, 5xx, 429) must not destroy the stored
        // refresh token or look like a sign-out; only a rejected/revoked token
        // ends the session.
        const apiError = toApiError(error);
        if (apiError.status === 401 || apiError.status === 409) {
          tokenStore.clear();
          if (!cancelled) setState({ status: "anonymous", me: null });
        } else if (!cancelled) {
          setState({ status: "unavailable", me: null });
        }
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const reconnect = useCallback(async () => {
    setState({ status: "loading", me: null });
    try {
      await refreshSession();
      const me = await getMe();
      setState({ status: "authenticated", me });
      return me;
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 401 || apiError.status === 409) {
        tokenStore.clear();
        setState({ status: "anonymous", me: null });
      } else {
        setState({ status: "unavailable", me: null });
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setState({ status: "anonymous", me: null });
      router.replace("/login");
    });
    return () => setSessionExpiredHandler(null);
  }, [router]);

  // Signing out in one tab must not leave another tab believing it is still
  // signed in. A rotated token (newValue present) is left alone: the other tab
  // adopts it on its next refresh, and reacting to it here would loop.
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const onStorage = (event) => {
      if (event.key !== REFRESH_TOKEN_KEY || event.newValue) return;
      tokenStore.clear();
      setState({ status: "anonymous", me: null });
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const session = await loginRequest(credentials);
      tokenStore.setTokens({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });

      try {
        const me = await getMe();
        queryClient.clear();
        setState({ status: "authenticated", me });
        return me;
      } catch (error) {
        tokenStore.clear();
        throw error;
      }
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    // Invalidate in-flight refreshes immediately, then revoke server-side with
    // the still-in-memory access token.
    const { refreshToken } = tokenStore.beginLogout();
    try {
      if (refreshToken) await logoutRequest(refreshToken);
    } catch {
      // Revocation is best-effort: sign-out locally even if the call fails.
    }
    tokenStore.clear();
    queryClient.clear();
    setState({ status: "anonymous", me: null });
    router.replace("/login");
  }, [queryClient, router]);

  const reload = useCallback(async () => {
    const me = await getMe();
    setState({ status: "authenticated", me });
    return me;
  }, []);

  const value = useMemo(
    () => ({
      status: state.status,
      me: state.me,
      isAuthenticated: state.status === "authenticated",
      login,
      logout,
      reload,
      reconnect,
    }),
    [state.status, state.me, login, logout, reload, reconnect],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}

export function usePermissions() {
  const { me } = useAuth();
  const permissions = me?.permissions ?? EMPTY_PERMISSIONS;
  const scopes = me?.scopes ?? null;

  return useMemo(() => {
    const managementOnly = isManagementOnlyAccount(me);
    const allow = (key) => !(managementOnly && isParticipantPermission(key));
    const can = (key) => allow(key) && hasPermission(permissions, key);
    const canAny = (keys) => Array.isArray(keys) && keys.some((key) => can(key));
    const canAll = (keys) => Array.isArray(keys) && keys.every((key) => can(key));
    const canForEvent = (key, eventId, departmentId) => {
      if (!key || !allow(key)) return false;
      if (!scopes) return hasPermission(permissions, key);
      if (hasPermission(scopes.global ?? [], key)) return true;
      if (eventId && hasPermission(scopes.events?.[eventId] ?? [], key)) return true;
      if (departmentId && hasPermission(scopes.departments?.[departmentId] ?? [], key)) return true;
      return false;
    };
    const canAnyForEvent = (keys, eventId, departmentId) =>
      Array.isArray(keys) && keys.some((key) => canForEvent(key, eventId, departmentId));

    return {
      permissions,
      scopes,
      can,
      canAny,
      canAll,
      canForEvent,
      canAnyForEvent,
    };
  }, [me, permissions, scopes]);
}
