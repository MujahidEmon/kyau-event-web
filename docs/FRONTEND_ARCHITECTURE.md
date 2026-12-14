# Frontend Architecture

This document describes the architecture as it **is** and the direction new work
must follow. It is intentionally incremental: the existing structure is sound and
well documented in `AGENTS.md`; the goal is to remove duplication, not to
reorganise the repository.

---

## 1. Runtime shape

```
Next.js 16 App Router (app/)
├─ app/layout.js              root: InteractiveGradient → MotionProvider → QueryProvider → ToastProvider → AuthProvider
├─ app/(auth)/…               public auth group
├─ app/(dashboard)/…          authenticated group (layout gates with inert + Splash)
├─ app/certifications/…       public certificate verification
└─ app/globals.css            imports prototype.css then app.css (app.css wins)
```

- All authenticated screens are client components: tokens live in the browser.
- `app/(dashboard)/layout.jsx` keeps `{children}` mounted and gates with `inert`
  + an overlay (required by Cache Components validation).
- Data access is client-side only (TanStack Query on top of `lib/api.js`).

## 2. Layers and the rule for each

| Layer | Location | May do | May not do |
|---|---|---|---|
| UI primitive | `components/ui/*` | Render, accept props, expose ARIA | Fetch, know endpoints, import feature modules |
| Shell | `components/layout/*` | Navigation, session chrome, body classes | Fetch feature data except notifications |
| Feature component | `components/<domain>/*` | Compose primitives, read query hooks | Call axios directly |
| Page | `app/(dashboard)/**/page.jsx` | Compose feature components, own route-level gating and mutations | Re-implement primitives or business rules |
| Hook | `hooks/*`, `lib/*-context.jsx` | Encapsulate reusable state/lifecycle | Render |
| Service | `lib/api/<domain>.js` | Build requests for one domain, unwrap envelopes | Contain React state |
| Rules/utility | `lib/*.js` | Pure functions: permissions, formats, action matrices | Touch the DOM |
| Schema | `lib/schemas/*`, per-form zod schemas | Mirror backend field names/enums | Invent fields |

Every request goes through `lib/api.js`. A page never calls `axios`, never
computes a business state the server owns, and never sends a status, price,
role, `userId`, or permission in a body.

## 3. State ownership

| State | Owner | Storage |
|---|---|---|
| Session tokens | `lib/token-store.js` | access token in memory, refresh token in `localStorage` |
| Identity + effective permissions | `lib/auth-context.jsx` (`GET /auth/me`) | React context |
| Server data | TanStack Query (`lib/query-keys.js` factories) | in-memory cache |
| Forms | `react-hook-form` + zod | component state |
| Ephemeral UI (dialogs, filters, scanner) | the owning component | local state/refs |
| Camera stream | `hooks/useQRScanner` (target) | refs, always torn down |

Do not add a second store, a second API client, or a second permission mirror.

## 4. Permission model

- `usePermissions()` exposes `can(key)`, `canAny(keys)`, and (new) `canAll(keys)`
  over the permission set returned by `/auth/me`.
- Route-level gates use `PermissionGate`.
- Data screens still render `403/404` as `AccessDenied` through `ErrorState`
  because the server is authoritative.
- Event actions must not be re-derived per page. `lib/event-actions.js` owns the
  status + permission → allowed-action matrix; `useEventPermissions(event)`
  exposes it. Pages consume it and pass the result to buttons.
- A permission string that does not exist in `PERMISSION_KEYS` must fail closed
  (it already does) and be caught by the catalog parity test.

## 5. API conventions

- `lib/api/helpers.js` provides `unwrap`, `unwrapList`, `listParams`.
- Errors are normalized once with `toApiError`; UI branches on `code`.
- `PATCH`/`POST` mutations are never auto-retried (query client default).
- After a mutation, invalidate the affected keys: the resource, its list,
  `["event", id]` where counts change, and `["dashboard"]` where rollups change.
- `204` responses are never parsed.
- Idempotency keys belong to the caller (registration create, payment submit) and
  must be generated once per user intent, not per render.

## 6. Feature structure

The existing convention (domain folders under `components/` and domain modules
under `lib/api/`) is preserved. New work that outgrows its folder should use the
feature layout from the brief:

```
features/<domain>/
├─ components/
├─ hooks/
├─ services/      (or lib/api/<domain>.js when the module already exists)
├─ schemas/
└─ utils/
```

The QR scanner is the first migration candidate: camera lifecycle belongs in
`hooks/useQRScanner.js`, presentation in `components/attendance/qr-scanner/*`,
and `POST /attendance/check-in` stays in `lib/api/attendance.js`. The scanner
must keep working during the move; no behaviour change in the same commit as a
structural move.

## 7. Component budget

| Kind | Target | Action when exceeded |
|---|---:|---|
| Primitive | 50–150 | Split variants out |
| Feature card/dialog | 50–200 | Extract sections, keep the container thin |
| Page | 50–150 | Extract cards; a page composes, it does not implement |
| Hook/service | 50–200 | Split by responsibility |

Current offenders (`events/[id]` 928, `events/[id]/committees` 732, `users` 557,
`dashboard` 441) are reduced by extraction in separate, behaviour-preserving
changes. Do not mix a refactor with a feature change.

## 8. Motion

- `components/ui/motion.jsx` + `lib/motion.js` are the only animation entry
  points; `MotionConfig reducedMotion="user"` is mandatory.
- Animate `transform`/`opacity` only, keep durations under ~400ms for chrome
  interactions, and never delay a verification result or camera frame for motion.
- Prefer the existing variants; add tokens (`SPRING`, durations) to
  `lib/motion.js` rather than inline spring numbers.
- Keep heavy motion off the scanner and large tables.

## 9. Design system

- `app/prototype.css` is the ported design system; `app/app.css` is app-only.
  Do not hand-edit the prototype; re-extract it if the source prototype changes.
- Use existing tokens and classes (`btn`, `card`, `badge`, `fld`/`input`, `seg`,
  `phead`, `nav`). New surfaces use the liquid-glass variables (`--lg-*`), never
  one-off blurs.
- Radii should come from `--r-*`; new work must not add another hardcoded radius
  for an existing surface type.
- Light theme only (`html { color-scheme: light }`); dark tokens stay dormant.

## 10. Responsive contract

Breakpoints in effect: 1180 (rail width), 1100/821 (icon rail), 820 (phone
shell), 640/600 (small phone), 380 (tiny). New work targets 820 (phone shell),
1100 (tablet rail), and desktop. Operational tools are mobile-first: scanner,
attendance table, QR ticket, registration forms.

## 11. Testing strategy

- Pure logic (permissions, action matrix, formats, error mapping, query keys) is
  tested with Vitest in `tests/`.
- `lib/api.js` interceptors and the auth state machine are the next targets;
  they need a mocked adapter rather than a browser.
- Component tests require `@testing-library/react` + `jsdom`; add them only with
  the first component test, and keep the node environment for pure tests.
- `npm run lint`, `npm run build`, `npm test` are gating for every change.

## 12. Refactor backlog (no behaviour change)

1. `Dialog` focus-restore effect.
2. Extract `SessionsCard`, `SpeakersCard`, `AssignmentsCard`, `LifecycleActions`
   out of `events/[id]/page.jsx`.
3. Extract committee dialogs out of `events/[id]/committees/page.jsx`.
4. Extract user dialogs out of `users/page.jsx`; wire `updateUser`.
5. Merge `aurora.jsx` + `interactive-gradient.jsx` into one `Backdrop`.
6. One navigation registry for sidebar, tab bar, footer nav, and (permission
   filtered) event tabs.
7. Delete dead primitives (`StatCard`, `CardBody`, `Checkbox`) or adopt them.
8. Tokenize springs and radii; delete dead prototype clusters.
