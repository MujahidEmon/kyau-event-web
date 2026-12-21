# KYAU Event Web

Admin and organizer dashboard for the KYAU University Event Management System.
Built with Next.js (App Router), React, JavaScript, and the CSS design system
ported from the project prototype (`app/prototype.css`), against the existing
`kyau-event-backend` REST API.

## Requirements

- Node.js 20+ (developed on Node 24)
- The backend API running locally at `http://localhost:4000`

## Getting started

```bash
npm install
cp .env.example .env.local   # then adjust if needed
npm run dev
```

Open http://localhost:3000.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:4000/api/v1` | Base URL of the REST API, including `/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Public origin of this app (metadata, sitemap, reset links) |

Both values are **inlined at build time**. `next.config.mjs` refuses to start a
dev/build without `NEXT_PUBLIC_API_BASE_URL`, so a misconfigured deploy fails
loudly instead of shipping a client that calls the wrong origin.

Only `.env.example` is committed. `.env.local` is ignored by git.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build (runs `check:bundle` after) |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Vitest unit suites |
| `npm run check:bundle` | Assert no seeded dev password is in `.next/static` |

## Project structure

```
app/                  App Router pages and layouts
app/prototype.css     Design system ported verbatim from the HTML prototype
app/app.css           Small app-only style additions
app/(auth)/           Sign-in and password reset (public)
app/(dashboard)/      Authenticated admin console shell and screens
app/certifications/   Public certificate verification
components/ui/        Small primitives (Button, Card, Badge, Field, …)
components/ui/motion.jsx  Motion provider, FadeIn/Stagger, TiltItem, Magnetic
components/ui/aurora.jsx  Pointer spotlight + drifting aurora background
components/layout/    Sidebar, topbar, notification bell, mobile nav, page header
components/events/    Event form, tabs, picker, announcements
components/account/   Profile and password forms
components/public/    Certificate lookup (used by verification)
hooks/                useAuthedQuery / usePublicQuery / debounce
lib/                  API client, token store, auth context, permissions, formatting
lib/api/              One module per domain
lib/schemas/          Zod schemas shared by forms and tests
scripts/              Build-time guards
tests/                Vitest suites
public/               Static assets
docs/                 Project context, API reference, build plan, UI reference
docs/design/          Interactive HTML dashboard prototype
docs/reference/       Copies of the backend design documents
```

## Current state

The web app is the **admin and event-staff console**, and its `/dashboard` also
serves a participant-facing event experience for students: published events open
to the account are listed with their dynamic registration form, active
registrations, and any assigned event roles. `/` redirects to `/login`, sign-in
lands directly on `/dashboard`, and the old `/discover` routes redirect to
`/dashboard`.

| Area | Routes |
|---|---|
| Public | `/login`, `/reset-password`, `/certifications/verify/[code]` |
| Session | `/profile` |
| Overview | `/dashboard` (role-aware; Super Admin gets approvals/venues/departments, students get event discovery with registration) |
| Events | `/events`, `/events/new`, `/events/[id]`, `/events/[id]/edit` |
| Event tabs | `/events/[id]/registrations`, `form`, `payments`, `committees`, `feedback`, `certificates`, `reports`, `tour` (attendance via `/attendance/[eventId]`) |
| Registrations | `/registrations` (event picker), `/registrations/[id]` |
| Payments | `/payments` (event picker), `/events/[id]/payments`, `/payment-submissions/[id]` |
| Attendance | `/attendance` (event picker), `/attendance/[eventId]`, `/checkin` |
| Venues | `/venues`, `/venues/[id]` (Super Admin only; venue management) |
| Programs | `/committees`, `/feedback`, `/certificates`, `/reports`, `/notifications`, `/my-roles` |
| Administration | `/departments`, `/categories`, `/users`, `/approvals` |

- Admin is a central-only role: it creates university-wide events and assigns
  their staff. It has no department-event access and no registration capability;
  registrations remain with the event's assigned staff/HOD and participants.
- Waitlist is deferred for the first release: event forms create events with
  waitlisting disabled, capacity-full registrations are rejected, and staff
  registration screens expose only approve and reject.

Known gaps that are backend, not UI:

- No role-catalog endpoint, so the People screen can revoke a role but cannot
  grant a new one (it needs a `roleId` it cannot discover).
- Payment proof access may return `url: null` without managed storage; the
  viewer shows metadata and says so.
- Notifications are in-app only; there is no email or push delivery.
- Forgot-password is `501 feature_unavailable`; reset links are issued by an
  administrator from the People screen and redeemed at `/reset-password`.

## Deployment

Vercel CLI is the intended host (Next.js). First deploy the backend and DB using
`kyau-event-backend/docs/DEPLOYMENT.md`.

1. Set the build-time variables in Vercel (Production), then deploy:
   ```bash
   vercel link --yes --project kyau-event-web
   vercel env add NEXT_PUBLIC_API_BASE_URL production
   # https://<your-backend-host>/api/v1
   vercel env add NEXT_PUBLIC_SITE_URL production
   # https://<your-web-domain>
   vercel --prod
   ```
   Do not set `NEXT_PUBLIC_API_BASE_URL_FALLBACK` in production unless a second
   API origin is intentional (CSP adds it to `connect-src`).
2. `npm run build` validates the env and runs the postbuild bundle guard; it
   fails the build if a seeded development password reached the client bundle.
3. Add the deployed web origin to the backend's `CORS_ORIGINS` allow-list and
   set `PUBLIC_APP_URL` to the same origin; restart/redeploy the backend.
4. Serve with `npm start` behind HTTPS (the build emits HSTS and a strict CSP).
5. Verify after deploy: `/` redirects to `/login`, sign-in lands on
   `/dashboard`, `/discover` redirects to `/dashboard`, `/robots.txt` and
   `/sitemap.xml` respond, `/dashboard` redirects an anonymous visitor to
   `/login`, and a certificate code resolves on `/certifications/verify/…`.
6. The API must allow the deployed origin, and the camera permission is already
   declared for `/checkin` via the `Permissions-Policy` header.

Deferred hardening: a nonce-based CSP (the current one allows inline scripts for
Next's bootstrap), an httpOnly-cookie session BFF, and a container/CI pipeline.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Build fails with `NEXT_PUBLIC_API_BASE_URL must be set` | Export it in the shell running `next build`; `.env.local` is not read by a CI runner. |
| Every screen shows "Cannot reach the server" | API is down, or `NEXT_PUBLIC_API_BASE_URL` points at a different origin than the backend. |
| Browser blocks the API call | CSP `connect-src` (derived from the build-time API origin) or the backend `CORS_ORIGINS` does not include this origin. |
| Camera scanner does not start | The page must be on HTTPS (or localhost); the Permissions-Policy already allows `camera=(self)`. |
| A screen says "Not available to you" | The API answered 403/404; both mean outside your scope by design. Check the permission keys, not the role name. |
| `postbuild` fails on `DevPass12345` | A dev-only literal escaped a `NODE_ENV` branch into the client bundle. |

## Documentation

| Document | Contents |
|---|---|
| [`AGENTS.md`](./AGENTS.md) | Working brief: stack, hard rules, conventions, definition of done |
| [`docs/PROJECT-CONTEXT.md`](./docs/PROJECT-CONTEXT.md) | Product, roles, permissions, data model, state machines, workflows, feature status |
| [`docs/API-REFERENCE.md`](./docs/API-REFERENCE.md) | Every implemented endpoint, permission, request body, response shape, error code |
| [`docs/WEB-BUILD-PLAN.md`](./docs/WEB-BUILD-PLAN.md) | Architecture decisions, phases, and the screen backlog |
| [`docs/UI-REFERENCE.md`](./docs/UI-REFERENCE.md) | Navigation, design tokens, components, and prototype/API mismatches |
| [`docs/design/kyau-admin-dashboard.html`](./docs/design/kyau-admin-dashboard.html) | Interactive visual prototype (open in a browser) |

The live OpenAPI document is available at `/api/v1/openapi.json` and
`/api/v1/docs` while the backend runs. When the docs and the API disagree, the
API wins.

## Related repositories

- `kyau-event-backend` — Express 5 + Prisma REST API
- Student mobile app — React Native + Expo (separate repository)
