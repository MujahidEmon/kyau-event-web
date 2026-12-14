# Web Build Plan

Ordered plan for building the dashboard in this repository. Each phase ends with
something usable against the local backend. The API contract is in
`API-REFERENCE.md`; the rules are in `PROJECT-CONTEXT.md` and `AGENTS.md`.

---

## 1. Scope

### In scope

- Login/logout/session restoration, permission-driven navigation.
- Role-aware dashboard (institution / department / assigned-event scope).
- Events: discovery, management list, create/edit, lifecycle, sessions,
  speakers, staff assignments, registration window, custom registration form.
- Registrations: list, detail, approve/reject/waitlist/cancel, history, export.
- Payments: per-event configuration, method accounts, submission review
  (verify/reject/resubmission/notes), refunds (Super Admin).
- Venues: catalogue, room requests, approval queue, availability.
- Attendance: ticket view/reissue, QR check-in, manual check-in, corrections.
- Committees and tasks; announcements; in-app notifications.
- Feedback forms/summary; certificates config/issue/revoke/download.
- Reports and CSV exports.
- Administration: departments, users, roles, categories.

### Out of scope (no backend support — do not build)

- Email “forgot password”; use the admin-issued reset flow.
- Audit-log screen; settings screen.
- Push notifications (in-app only).
- Session-level attendance.
- A payment gateway.
- Self-registration UI unless the backend flag is enabled.
- Per-participant tour groups or seat allocation.

---

## 2. Architecture decisions

### 2.1 Rendering and data

- App Router, route groups, **client components for authenticated screens**.
  Tokens live in the browser, so server components must not fetch protected data
  with secrets they do not have.
- **TanStack Query** for server state: caching, background refetch, mutation
  invalidation, retry policy.
- One axios instance (`lib/api.js`) with token injection and single-flight
  refresh. Domain modules (`lib/api/events.js`, `lib/api/payments.js`, …) call
  it; components never call axios directly.
- **No client-side business rules.** Do not pre-compute eligibility, capacity,
  confirmation, or prices. Read server flags and refetch after mutations.

### 2.2 Forms

- `react-hook-form` + `zod` resolvers. Mirror backend field names and enums.
- Map `400` `errors[]` onto fields; show `409`/`422` `message` at the top or next
  to the action.
- Every mutation has a disabled/pending state and disables double-submit.

### 2.3 Tokens

Phase 1 follows the documented Option A:

- Access token in memory; refresh token in `localStorage`.
- `tokenStore.hydrate()` once at boot; restore the session by calling
  `/auth/refresh` then `/auth/me`.
- Single-flight refresh; on `409 refresh_token_reused` or failed refresh, clear
  tokens and redirect to `/login`.

Keep all token access in `lib/token-store.js` so a later BFF/httpOnly-cookie
upgrade changes one module (and requires setting `CORS_ORIGINS` on the backend).

### 2.4 Permissions

- `useAuth()` exposes `me`, `loading`, `login`, `logout`.
- `usePermissions()` exposes `can(key)`, `canAny(...keys)`.
- Navigation and action buttons are filtered by keys. Pages still handle
  `403`/`404` because the server is authoritative.
- Role names are displayed, never used for gating.

### 2.5 Styling and components

- Tailwind v4 with the tokens already in `app/globals.css` (brand green
  `#0F8943`, accent `#DB6016`, light/dark surfaces).
- Build small primitives rather than pulling a full component framework:
  `Button`, `IconButton`, `Card`, `StatCard`, `Badge`, `Table`, `Tabs`,
  `Field`, `Input`, `Select`, `Textarea`, `Checkbox`, `Switch`, `Dialog`,
  `Drawer`, `Toast`, `EmptyState`, `ErrorState`, `Skeleton`, `Pagination`.
- Inline SVG icon set (copy paths from the prototype, do not import a large icon
  library).
- Mobile consideration: the prototype includes a responsive sidebar + tab bar.
  The dashboard is desktop-first but must remain usable at tablet widths.

### 2.6 Next.js 16 notes

- `next.config.mjs` has `cacheComponents` and `partialPrefetching` enabled. Keep
  authenticated pages client-rendered; do not rely on fetch caching.
- `next dev`/`next build` maintain `AGENTS.md` blocks — leave those blocks intact.
- Use the generated route types; run `npm run build` after adding routes.

---

## 3. Target structure

```
app/
├─ layout.js
├─ globals.css
├─ page.js                          # public landing → link to /login
├─ (auth)/
│  └─ login/page.jsx
├─ (dashboard)/
│  ├─ layout.jsx                    # AuthProvider + QueryProvider + shell guard
│  ├─ page.jsx                      # role-aware overview
│  ├─ events/
│  │  ├─ page.jsx                   # management list
│  │  ├─ new/page.jsx
│  │  └─ [id]/
│  │     ├─ page.jsx                # detail + actions
│  │     ├─ edit/page.jsx
│  │     ├─ registrations/page.jsx
│  │     ├─ payments/page.jsx
│  │     ├─ attendance/page.jsx
│  │     ├─ committees/page.jsx
│  │     ├─ feedback/page.jsx
│  │     ├─ certificates/page.jsx
│  │     └─ reports/page.jsx
│  ├─ registrations/page.jsx        # my queue / all-scope queue
│  ├─ payments/page.jsx             # review queue
│  ├─ attendance/
│  │  ├─ page.jsx                   # event picker
│  │  └─ [eventId]/page.jsx         # list + corrections
│  ├─ checkin/page.jsx              # scanner
│  ├─ venues/
│  │  ├─ page.jsx                   # catalogue + booked state
│  │  ├─ requests/page.jsx          # allocation approvals
│  │  └─ [id]/page.jsx              # schedule
│  ├─ committees/page.jsx           # /committees/me + tasks
│  ├─ reports/page.jsx
│  ├─ feedback/page.jsx
│  ├─ certificates/page.jsx
│  ├─ departments/page.jsx
│  ├─ users/page.jsx
│  ├─ categories/page.jsx
│  └─ notifications/page.jsx
├─ certifications/verify/[code]/page.jsx   # public verification (optional)
components/
├─ ui/…
├─ layout/…
├─ events/…
lib/
├─ api.js
├─ token-store.js
├─ auth-context.jsx
├─ permissions.js
├─ query-client.jsx
├─ query-keys.js
├─ errors.js
├─ format.js
└─ api/{auth,events,registrations,payments,venues,attendance,committees,reports,users,departments,categories,feedback,certificates,notifications}.js
docs/
├─ PROJECT-CONTEXT.md
├─ API-REFERENCE.md
├─ WEB-BUILD-PLAN.md
├─ UI-REFERENCE.md
├─ design/kyau-admin-dashboard.html
└─ reference/…
```

---

## 4. Build order

### Phase 0 — Foundation

Deliverables:

1. `lib/token-store.js`, `lib/api.js` (axios, interceptors, single-flight
   refresh), `lib/errors.js` (`toApiError`).
2. `lib/permissions.js` (all keys from `API-REFERENCE.md` §3, grouped constants).
3. `lib/query-client.jsx` (QueryClient provider + defaults).
4. `lib/auth-context.jsx` (`AuthProvider`, `useAuth`, `usePermissions`).
5. UI primitives + app shell (sidebar, topbar, page header, mobile tab bar).
6. `app/(auth)/login/page.jsx`.
7. `app/(dashboard)/layout.jsx` guard + redirect.
8. `lib/format.js` (dates in event timezone/Asia-Dhaka, money BDT, enums →
   labels).

Acceptance:

- Login with a real seeded admin works; refresh restores the session after reload.
- Wrong credentials show the generic `401` message; no user enumeration.
- `403`/`404` render an access state, not a crash.
- Logout revokes and clears tokens.
- `npm run lint` and `npm run build` pass.

### Phase 1 — Dashboard and administration bootstrap

Screens: `/` overview, `/departments`, `/categories`, `/users`.

| Screen | Endpoints | Permission |
|---|---|---|
| Overview | `GET /dashboard` | any authenticated |
| Departments | `GET/POST /departments`, `PATCH /departments/{id}`, `PATCH /departments/{id}/status` | `department:*` |
| Categories | `GET /event-categories`, `POST`, `PATCH` | `category:create/update` |
| Users | `GET /users`, `GET /users/{id}`, `POST /users`, `PATCH /users/{id}`, `PATCH /users/{id}/status`, `GET/POST /users/{id}/roles`, `DELETE /users/{id}/roles/{roleId}`, `POST /users/{id}/password-reset` | `user:*` |

Acceptance:

- Dashboard renders the correct scope; `scope: "NONE"` shows empty states, not an
  error; `verifiedAmount: null` shows “—”.
- Department create/edit/status; deactivation explains `422 department_in_use`.
- User provisioning shows the one-time `initialPassword` in a copy-once dialog
  that cannot be reopened.
- Role assignment is Super-Admin-only in the UI (matches the server).
- Admin password reset returns a token for out-of-band delivery, with copy.

### Phase 2 — Events

Screens: `/events` (management list), `/events/new`, `/events/[id]`,
`/events/[id]/edit`.

Endpoints:

- `GET /events/manage/list`, `GET /events/{id}`, `POST /events`,
  `PATCH /events/{id}`, `GET /events/{id}/status-history`.
- Lifecycle: `submit`, `approve`, `reject`, `publish`, `cancel`, `complete`,
  `archive`; `PATCH /events/{id}/registration-window`.
- Sub-resources: sessions/speakers CRUD, assignments CRUD.
- `GET /event-categories`, `GET /venues`, `GET /departments`, `GET /users`
  (staff pickers), `POST /media/uploads` (`EVENT_COVER`).

UX requirements:

- Create/edit form mirrors §4.1 exactly, with a date-window validator that
  matches `endAt > startAt`, `registrationCloseAt <= startAt`,
  `registrationOpenAt < registrationCloseAt`.
- Show `derivedState` (registration open/ongoing) as computed badges.
- Show only legal lifecycle buttons for the current status and permissions;
  handle `409 invalid_transition` / `422` messages anyway.
- Explain locked dates/capacity once registrations exist.
- Managed venue picker shows `booked`/`nextBooking`; publish explains
  `venue_not_approved`.
- Cover upload is optional; if storage is `local-dev`, do not render a broken
  image (there is no public URL).

Acceptance:

- Organizer creates a draft for their department and submits it.
- Super Admin approves; Dept Admin publishes; a cancelled event cannot check in.
- Sessions, speakers, and assignments can be managed; committee membership does
  not reveal event admin controls.
- Status history renders chronologically with actor and reason.

### Phase 3 — Registrations and form builder

Screens: `/events/[id]/registrations`, `/registrations` (my queue),
`/registrations/[id]`, form-builder tab on the event page.

Endpoints: list/detail/history, approve/reject/waitlist/cancel, form fields CRUD,
create registration (used by the mobile app, but test it here), participant CSV.

UX requirements:

- Tabs/filters: status, payment status, search, pagination from `meta`.
- Row actions respect `registration:approve/reject/waitlist`.
- Approve on a `WAITLISTED` row is presented as “Promote and approve”.
- Show the confirmation explanation: a paid registration stays `APPROVED` until
  payment is verified.
- Form builder supports the eight field types; `SELECT`/`MULTISELECT` require
  options; deletion warns once answers exist.
- CSV download via blob; the endpoint is guarded by `report:export`. Surface
  `X-Export-Truncated`.

Acceptance:

- A pending paid registration cannot be shown as confirmed after approval alone;
  refetch shows the real status.
- Rejection requires a reason; success frees capacity (refetch count).
- Duplicate/capacity/window errors show the server message.

### Phase 4 — Payment configuration and review

Screens: event payments tab, `/payments` review queue,
`/payment-submissions/[id]` (or a drawer).

Endpoints: config GET/PUT, method accounts POST/DELETE, event submissions list,
submission detail, proof, verify/reject/resubmission/notes/under-review, reviews,
refunds for Super Admin.

UX requirements:

- Paid/free toggle drives fee validation (paid → fee > 0; free → 0).
- Method accounts are per method; show enabled state and receiver account.
- Proof viewer: fetch proof metadata; if `url` exists, open it; otherwise show
  file metadata and a clear “preview unavailable in this environment” note.
- Review actions require a reason for reject/resubmission; verify shows the
  cascade note (“registration may now be confirmed”).
- Never use the words “auto-verified” or “gateway”.
- Refunds are record-only and Super-Admin-only; show `moneyMoved: false`.

Acceptance:

- An assigned verifier sees the queue; a Dept Admin without the assignment sees
  an access state.
- Amount mismatch, duplicate reference, proof required, and closed window errors
  are all surfaced distinctly.
- After verify, the registration and ticket state is refetched.

### Phase 5 — Venues and room allocation

Screens: `/venues`, `/venues/[id]`, `/venues/requests`, event venues tab.

Endpoints: venues CRUD (Super Admin), availability, schedule, event allocations,
allocation list/approve/reject/cancel.

UX requirements:

- Catalogue shows `booked` and `nextBooking`; filter by availability window.
- “Request room” is visible only with `venue:request` (Dept Admin) and explains
  that only the Head of Department may request.
- Approval queue is Super-Admin-only; reject requires a note.
- Show overlapping-booking `409` clearly and offer another window.

Acceptance:

- Requesting, approving, and cancelling updates `events.venueId` behavior as the
  server describes; refetch the event after approval.
- Publishing an event with a pending room shows `venue_not_approved`.

### Phase 6 — Attendance and check-in

Screens: `/checkin` (scanner), `/attendance/[eventId]`, ticket view on
registration detail.

Endpoints: ticket get, reissue, check-in, manual, list, corrections.

UX requirements:

- Ticket QR rendered from `qrPayload` on demand; note that each fetch rotates
  the token.
- Scanner uses the device camera (e.g. `@zxing/browser` or `html5-qrcode`) and
  also accepts manual token paste. Debounce and prevent double submits.
- Check-in result screen shows participant name, method, time, and the specific
  error code for invalid/used/revoked/wrong-event/closed-window.
- Manual check-in requires a reason and is for SCANNER/ORGANIZER assignments.
- Attendance list supports filters and corrections (reason required).

Acceptance:

- A scanner assigned to event A gets a clear denial on event B.
- A second scan of the same ticket reports “already used”.
- Corrections append and the list refetches.

### Phase 7 — Committees, tasks, announcements, notifications

Screens: event committees tab, `/committees`, notification bell/drawer.

Endpoints: committees CRUD, members, tasks CRUD, `/committees/me`, announcements,
notifications list/read/read-all.

UX requirements:

- Committee members see only their committees; leads see their committee’s tasks.
- A plain member can edit only `status`/`notes` of their own task.
- Announcements are posted to confirmed registrants; show that consequence.
- Notification drawer polls/refetches on focus; `meta.unread` drives the badge.

Acceptance:

- Cross-event access is denied consistently.
- After posting an announcement, the success message does not promise email/push.

### Phase 8 — Feedback and certificates

Screens: event feedback tab, feedback summary, certificate config/issue tab,
public `/certifications/verify/[code]` (optional but useful).

Endpoints: feedback form GET/PUT, submit (participant), summary; certificate
config GET/PUT, list, get/issue per registration, download, revoke, reissue,
public verify.

UX requirements:

- Feedback form builder: `RATING`, `TEXT`, `SINGLE_CHOICE`, `MULTI_CHOICE`;
  options only for choice types; locked once submissions exist.
- Summary shows aggregates only — never participant identities.
- Certificate PDF requires the Bearer header: fetch a blob and trigger a
  download; show file errors.
- Public verification page is unauthenticated and minimal.

Acceptance:

- Eligibility failures show the server message.
- Revoke/reissue preserve history; refresh the list.
- No claim that feedback is anonymous.

### Phase 9 — Reports and exports

Screens: `/reports` (department/institution), event reports tab.

Endpoints: dashboard rollups, event reports, department/institution summaries,
participant list + CSV.

UX requirements:

- Charts are simple (CSS/SVG bars) and driven by server aggregates.
- `verifiedAmount: null` → “—” with an explanatory tooltip.
- Exports download blobs and surface truncation.
- All numbers come from the server; no client aggregation across pages.

### Phase 10 — Hardening and release

Status after the production-readiness pass:

- [x] Loading skeletons, empty states, error boundaries and retry affordances.
  `app/error.jsx`, `app/global-error.jsx` and `app/(dashboard)/error.jsx` exist;
  `ErrorState` treats 403/404 as a denied state with no retry.
- [x] Keyboard/focus states, labels, contrast, reduced motion. Dialog focus trap
  and restore, table `aria-label`/`aria-busy`, field `aria-describedby`, skip
  link, mobile tabs as links, `aria-live` on check-in results.
- [x] Table virtualization — not needed; lists are server-paginated.
- [x] Unit tests: permission mapper, error mapper, formatters, form validation,
  token-store rotation (`tests/`, `npm test`).
- [ ] Component tests with React Testing Library — still optional.
- [ ] Manual end-to-end checklist across the four personas — run against a
  seeded backend before each release.
- [x] `npm run lint`, `npm run build` (build runs `check:bundle`).
- [x] Deployment: build-time `NEXT_PUBLIC_*` values, `CORS_ORIGINS`, HTTPS,
  CSP/HSTS headers, `robots.txt`, `sitemap.xml` (see README).
- Deferred: nonce-based CSP, httpOnly-cookie session BFF, container/CI pipeline.

---

## 5. Permission-driven navigation

Suggested nav groups (adapt labels from `UI-REFERENCE.md`):

| Group | Item | Required to show |
|---|---|---|
| Work | Dashboard | authenticated |
| Work | Events | `event:read_dept` or `event:read_assigned` or `event:create` |
| Work | Registrations | `registration:read_dept` or `registration:read_assigned` |
| Work | Payments | `payment:read_assigned` or `payment:configure` |
| Work | Check-in | `attendance:checkin` or `attendance:manual_checkin` |
| Programs | Venues | `venue:read` |
| Programs | Certificates | `certificate:issue` or `certificate:revoke` |
| Programs | Feedback | `feedback:read_summary` |
| Administration | Departments | `department:read` |
| Administration | People | `user:read_dept` |
| Administration | Categories | `category:create` or `category:update` |
| Administration | Reports | `report:read_assigned` or `report:read_dept` or `report:read_any` |
| Administration | Audit log | **hidden** — no endpoint |
| Footer | Settings | **hidden** — no endpoint |
| Footer | Notifications | authenticated |

A scanner-only assignment may legitimately see just Check-in and Events.

---

## 6. Query and mutation conventions

```js
// lib/query-keys.js
export const keys = {
  me: ['me'],
  dashboard: ['dashboard'],
  events: (filters) => ['events', filters],
  event: (id) => ['event', id],
  registrations: (eventId, filters) => ['registrations', eventId, filters],
  payments: (eventId, filters) => ['payments', eventId, filters],
  venues: (filters) => ['venues', filters],
  allocations: (filters) => ['allocations', filters],
  notifications: (filters) => ['notifications', filters],
};
```

Rules:

- Include every server filter in the key.
- After a mutation, invalidate the item, its list, and anything that shows counts
  (dashboard, reports).
- Keep `staleTime` short for queues (0–15 s) and longer for catalogues (5 min).
- Do not retry `400/401/403/404/409/422/501`; do retry network errors and 5xx.

---

## 7. Testing

Minimum:

- Unit: `permissions` (can/canAny), `errors` (envelope → message/code/fields),
  `format` (dates, money, enum labels), form schemas.
- Component: login form, permission-gated nav, a table with pagination/filters.
- Integration (optional, requires a running backend): login → dashboard → create
  event → submit; approve registration; verify payment; check-in.

Do not mock the backend contract in a way that hides drift. If you add a contract
test, hit the real API in a separate, opt-in script.

---

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Backend scope rules surprise the UI | Central `toApiError`, consistent 403/404 state, refetch after mutations |
| Token family revoked by parallel refresh | Single-flight refresh from day one |
| Stale counts after approvals/verification | Invalidate dashboard/report keys on every relevant mutation |
| Large tables | Server pagination; no client-side full lists |
| Proof/media unavailable (`url: null`) | Metadata-first viewer with an explicit fallback |
| Permission map drift | Keep `lib/permissions.js` mirroring `API-REFERENCE.md`; Super Admin `*` |
| Next.js 16 differences | Consult `node_modules/next/dist/docs/` when unsure; keep pages client-rendered |
