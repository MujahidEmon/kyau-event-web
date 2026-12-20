/**
 * Where to go after a successful sign-in. The web console is admin-focused, so
 * every account lands on the dashboard. `?next=` wins only when it is a
 * same-origin path; otherwise the default `/dashboard` is used.
 */
export function resolvePostLoginPath(search = "", fallback = "/dashboard") {
  const next = new URLSearchParams(search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return fallback;
}
