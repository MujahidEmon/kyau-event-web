"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";

export function useAuthedQuery(options) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    ...options,
    enabled: isAuthenticated && (options.enabled ?? true),
  });
}
