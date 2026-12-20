<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# KYAU Event Web — project brief

This repository is the **web app for the KYAU University Event Management System**:
the admin and organizer console plus a participant-facing public experience
(discover, register, ticket, certificate). It consumes the existing
`kyau-event-backend` REST API under `/api/v1`. The backend is **not** in this
repository and must not be modified from here.

> Read this file first, then `docs/PROJECT-CONTEXT.md`.
> For endpoint detail, use `docs/API-REFERENCE.md` (current) over anything in
> `docs/reference/` (copies of backend design docs, some predate newer modules).

---

## 1. Fixed stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16, App Router (`app/`), no `src/` dir |
| Language | **JavaScript / JSX only.** No TypeScript. The backend is JS by project decision C-2. |
| UI | React 19 + the CSS design system ported from the prototype (`app/prototype.css`). No Tailwind: utilities were never used. |
| Data | TanStack Query v5, axios, `react-hook-form` + `zod` |
| QR | `qrcode.react` (render), `html5-qrcode` (camera scan) |
| Lint | ESLint (`eslint-config-next`) |
| Alias | `@/*` → repository root |
| Icons | Inline SVG components (the design prototype uses an inline icon set) |
| Recommended additions | TanStack Query, `react-hook-form` + `zod`, `qrcode`/`react-qr-code`, a QR scan library |

Do not introduce TypeScript, a different router, or a different CSS framework.

---

## 2. Current state

Every screen in `docs/WEB-BUILD-PLAN.md` is implemented against the live API.

- Built: `lib/` (axios client with single-flight refresh and token rotation
  guard, token store, auth context, permission mirror, formatters, query keys,
  error mapper), one API module per domain, shared UI (toast, dialog, data table,
  segmented filters, themed select, pagination), the authenticated shell,
  `/login`, `/reset-password`, `/profile`, and the screens listed in the README.
  Event tabs include the registration form builder, committees, certificates,
  feedback, reports and tours.
- The web console is **admin-focused**. `/` redirects to `/login` (config
  redirect; no public landing page), and sign-in lands directly on `/dashboard`
  for every account. `?next=` still returns to a requested same-origin page.
- The participant-facing experience lives on `/dashboard`. `/discover` and
  `/discover/[id]` are removed and redirect to `/dashboard`; the old public
  discover board was deleted. A participant login lands on `/dashboard`, which
  is event-focused: it lists published events open to the account, opens the
  event's dynamic registration form, shows the caller's active registrations,
  and keeps any assigned event roles as a secondary section. Active
  registrations link to `/registrations/[id]`; there is no standalone
  "My registrations" route.
- Index routes for `/registrations`, `/payments`, `/attendance`, `/feedback` and
  `/certificates` are staff event pickers; the review/management screens remain
  event-scoped (`/events/{id}/...`, `/attendance/{eventId}`). `/registrations`
  is gated on `registration:read_dept` or `registration:read_assigned`.
- Production hardening: build-time env gate in `next.config.mjs`, CSP/security
  headers, error boundaries, 403/404 denied states, metadata/robots/sitemap,
  Vitest suites, and a postbuild guard that keeps seeded passwords out of the
  client bundle.
- The UI is styled with the design system ported from
  `KYAU-Admin-Dashboard.html` (`app/prototype.css`); the login screen, shell, and
  overview mirror the prototype. Light theme is the default.
- Development accounts are listed on `/login` in dev builds only and created by
  `kyau-event-backend/scripts/seed-dev-users.mjs`.
- Attendance lives at `/attendance/[eventId]`, not under `/events/[id]`.
- The overview is at `/dashboard`; `/` is a redirect to `/login`.
- `app/(dashboard)/layout.jsx` always renders `{children}` inside `<Suspense>` and
  gates with an overlay: Next.js 16 Cache Components fails validation when a
  layout drops the subtree, and navigation hooks need a boundary on dynamic
  segments. Client pages must hold queries with `enabled: isAuthenticated`.
- Backend gaps the UI works around: no role-catalog endpoint (roles can be
  revoked but not granted), proof files may have `url: null`, notifications are
  in-app only.

---

## 3. Commands

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
npm start
```

Environment: copy `.env.example` to `.env.local` (already present locally).
`NEXT_PUBLIC_API_BASE_URL` must include `/api/v1`, e.g.
`http://localhost:4000/api/v1`.

The backend must be running for any real data. See
`docs/PROJECT-CONTEXT.md` §2 for backend boot, seeding, and the first-admin
procedure (the seed does **not** create users).

---

## 4. Non-negotiable rules

1. **The backend owns all business rules.** The client never computes
   registration/payment/venue state, never decides who may act, and never sends a
   status, price, role, `userId`, or permission in a body. Send the action and let
   the server decide.
2. **Never invent endpoints, fields, or response shapes.** Only call what exists
   in `docs/API-REFERENCE.md`. The backend's OpenAPI is drift-guarded, so any
   undocumented route does not exist.
3. **Gate UI on permission keys, not role names.** Use
   `GET /auth/me` → `data.permissions`. `usePermissions().can('event:publish')`.
   Role names are only labels in the UI.
4. **403 and 404 mean "not available to you."** Do not assume a 404 means the
   record is missing; outside-scope resources deliberately return 404 so
   existence is not leaked. Render the same empty/denied state for both.
5. **204 has no body.** Never call `.json()` on logout, deletes, `read-all`, or
   password change.
6. **Refresh tokens are single-flight.** Two parallel refreshes with the same
   token revoke the entire session family (`409 refresh_token_reused`). One
   shared promise, always.
7. **The JWT carries no roles or permissions** (`sub`, `tv` only). Never decode
   it for gating. Call `/auth/me`.
8. **Payments are manual.** Never say "auto-verified", "confirmed by gateway", or
   imply MFS/bank verification. A human verifier approves a submitted reference.
9. **Private files are never public URLs.** Payment proofs and registration
   documents are fetched through authorized endpoints; use the metadata/signed
   URL returned. Never construct a storage URL.
10. **Uploads are `multipart/form-data` with no manual `Content-Type`.** Max 5 MB,
    JPEG/PNG/WebP/PDF, and a `purpose`.
11. **Tickets rotate.** `GET /registrations/{id}/ticket` refreshes the active
    token, so render the QR on demand and do not cache it indefinitely.
12. **The backend is the only source of truth for dates/time.** Timestamps are
    ISO-8601 UTC. Display in `Asia/Dhaka` unless the event's `timezone` says
    otherwise; do not send local-time strings.
13. **No secrets in the client.** Only `NEXT_PUBLIC_*` values are safe. Never put
    a service credential in the browser bundle.
14. **Accessibility and empty/loading/error states are part of done**, not polish.

---

## 5. Documentation map

| Need | File |
|---|---|
| Product, roles, permissions, state machines, feature status | `docs/PROJECT-CONTEXT.md` |
| Every endpoint, permission, request body, response shape | `docs/API-REFERENCE.md` |
| Ordered implementation plan and screen backlog | `docs/WEB-BUILD-PLAN.md` |
| Visual/navigation reference and design tokens | `docs/UI-REFERENCE.md` |
| Interactive HTML prototype (open in a browser) | `docs/design/kyau-admin-dashboard.html` |
| Original backend role matrix | `docs/reference/ROLE-PERMISSIONS.md` |
| Original state transition spec | `docs/reference/STATE-TRANSITIONS.md` |
| Venue booking design | `docs/reference/VENUES.md` |
| Backend feature status and verified examples | `docs/reference/HANDOVER.md` |
| Client integration notes (older, pre-venues) | `docs/reference/DASHBOARD-NEXTJS.md` |

Precedence when sources disagree:

1. Running backend route code / live OpenAPI (`/api/v1/openapi.json`)
2. `docs/API-REFERENCE.md`
3. `docs/PROJECT-CONTEXT.md`
4. `docs/reference/*` copies

If you find a real conflict, note it and follow the higher-precedence source.

---

## 6. Conventions for this codebase

- **Route groups:** `app/(auth)/login`, `app/(dashboard)/...`.
- **Server vs client:** default to Server Components for static shells; use
  `'use client'` for interactive pages, forms, tables, and anything touching the
  token store.
- **Naming:** `kebab-case` directories, `PascalCase.jsx` components,
  `camelCase.js` modules. One component per file unless it is a tiny local
  primitive.
- **Data fetching:** one module per domain (`lib/api/events.js`), one query key
  factory. Do not fetch inside presentational components.
- **Forms:** `react-hook-form` + `zod`; mirror the server's field names exactly;
  map `400` `errors[]` onto fields.
- **Errors:** one `toApiError()` helper; branch on `code`, not on message text.
- **Styling:** the design system is ported verbatim from
  `KYAU-Admin-Dashboard.html` into `app/prototype.css` — use its classes
  (`.btn`, `.card`, `.stat`, `.badge`, `.fld`/`.input`, `.phead`, `.nav`, …)
  instead of inventing new ones. `app/app.css` holds small app-only additions.
  Do not hand-edit `prototype.css`; re-extract it if the prototype changes.
  **Light theme is the default**; dark tokens exist only under
  `[data-theme=dark]` and nothing applies them automatically.
- **Liquid glass:** the app-wide translucent skin (blur/specular edges/tint)
  lives in the "LIQUID GLASS" block at the end of `app/app.css` and is driven by
  `--lg-*` variables. Add new surfaces there rather than giving a component its
  own one-off blur; nested controls should use the `--lg-ctl` highlight only so
  blur passes do not stack.
- **Dates:** one formatting module (`lib/format.js`) using `Intl`. Never render a
  raw ISO string to a user.
- **Permissions:** one `lib/permissions.js` mirror of the backend catalog
  (`docs/API-REFERENCE.md` §3) and one `usePermissions()` hook. Permission keys
  are strings; typos fail closed (UI hidden, server still enforces).
- **Animation:** Motion (`motion/react`) is wired through
  `components/ui/motion.jsx` (`MotionConfig reducedMotion="user"`, `FadeIn`,
  `Stagger`, `TiltItem`, `Magnetic`, `AnimatedNumber`) with tokens in
  `lib/motion.js`. Backgrounds use `components/ui/aurora.jsx` (pointer spotlight
  + drifting brand blobs) and the theme CSS variables — never hardcode colours.
  Keep entrances short and never animate layout properties.

---

## 7. Definition of done

Before considering any task complete:

- `npm run lint` passes.
- `npm run build` passes.
- No new console errors on the touched route.
- Loading, empty, error, and permission-denied states exist for every new page.
- Mutations invalidate/refresh the affected queries; the UI reports the server
  `code` for `409`/`422` instead of a generic failure.
- Nothing in the UI claims a capability the backend does not have (see
  `docs/PROJECT-CONTEXT.md` §11).
- Docs updated if behavior or a documented endpoint mapping changes.
