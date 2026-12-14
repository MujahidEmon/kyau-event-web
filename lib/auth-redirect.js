/**
 * Where to go after a successful sign-in. `?next=` wins only when it is a
 * same-origin path; otherwise the participant calendar is the home screen.
 */
export function resolvePostLoginPath(search = "", fallback = "/discover") {
  const next = new URLSearchParams(search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return fallback;
}
