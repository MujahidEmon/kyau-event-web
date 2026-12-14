"use client";

import { useQuery } from "@tanstack/react-query";
import { shouldRetryQuery } from "@/lib/errors";

/**
 * For endpoints the backend documents as public (no Bearer required).
 * Unlike useAuthedQuery it does not wait for a session.
 */
export function usePublicQuery(options) {
  return useQuery({
    retry: shouldRetryQuery,
    ...options,
  });
}
