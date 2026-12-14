"use client";

import { Splash } from "@/components/layout/splash";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { AccessDenied } from "./state";

/**
 * Renders children only when the session holds the required permission keys.
 * Fails closed: an unknown key simply never matches.
 * Prefer one gate per route for action-only screens; data screens surface the
 * same state through ErrorState when the API answers 403/404.
 */
export function PermissionGate({ any, all, title, description, children }) {
  const { status } = useAuth();
  const { canAny, canAll } = usePermissions();

  if (status === "loading") return <Splash label="Checking your access…" />;

  const allowed = all?.length ? canAll(all) : any?.length ? canAny(any) : true;

  if (!allowed) return <AccessDenied title={title} description={description} />;

  return children;
}
