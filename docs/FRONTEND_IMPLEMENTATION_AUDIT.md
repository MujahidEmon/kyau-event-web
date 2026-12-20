# Frontend Implementation Audit

Date: 2026-12-14 · Scope: this repository only (`kyau-event-web`).
Sources of truth: `docs/API-REFERENCE.md` (implemented endpoints),
`docs/PROJECT-CONTEXT.md` (rules), `AGENTS.md` (conventions).

The application is **not greenfield**. Every screen in `docs/WEB-BUILD-PLAN.md`
exists and calls live endpoints. This audit records what is complete, what is
weak, and what cannot be built without backend work — so improvements extend the
existing system instead of replacing it.

Legend for status:

1. **Implemented and working**
2. **Implemented, needs improvement**
3. **Partially implemented**
4. **Not implemented**
5. **Requires backend API support**

---

## 1. Foundation

| Area | Files | Status | Notes |
|---|---|---|---|
| API client, single-flight refresh, rotation guard | `lib/api.js`, `lib/token-store.js` | 1 | `refreshPromise` shared; `applyRotation` compare-and-set; verified by `tests/token-store.test.js` |
| Session state machine | `lib/auth-context.jsx` | 1 | `loading → authenticated` / `anonymous` / `unavailable`; transient errors keep the stored refresh token; `reconnect()` |
| Permission mirror + hook | `lib/permissions.js`, `lib/auth-context.jsx` | 2 | Wildcards and fail-closed matching tested. Missing: `canAll` on the hook, catalog↔docs parity test, event-scope helper |
| Server state | `lib/query-client.jsx`, `lib/query-keys.js`, `hooks/use-authed-query.js` | 2 | One cache; `staleTime 15s`; retry only for network/5xx. Weak: `useAuthedMutation` absent, literal keys in ~20 invalidations, `staleTime` magic numbers |
| Error handling | `lib/errors.js` | 1 | `toApiError`, code-first messages, `fieldErrors`, `shouldRetryQuery`, `isForbidden/isNotFound`. Weak: no `isConflict/isUnprocessable`, non-Axios throwables become `network_error` |
| Formatting | `lib/format.js` | 2 | `Intl`-based, timezone-aware. Weak: only the event teaser passes `event.timezone`; `formatMoney` drops decimals; `toDateTimeInput` is browser-local |
| Design system | `app/prototype.css`, `app/app.css` | 2 | Complete token set + liquid-glass layer. Weak: `app.css` overrides ~60 prototype rules; radii bypass `--r-*`; dead dark-theme/background clusters |
| Motion | `lib/motion.js`, `components/ui/motion.jsx` | 3 | Primitives are sound (`FadeIn`, `Stagger`, `TiltItem`, `AnimatedNumber`, reduced motion) but used by 2 pages only |
| Tests | `tests/*.test.js` (5 files, 316 lines) | 2 | Pure logic covered. No component/hook/api tests, no jsdom, no CI |
| Build guards | `next.config.mjs`, `scripts/check-bundle.mjs` | 1 | Env gate, CSP/security headers, seeded-password scan wired to `postbuild` |

## 2. Screens

| Screen | Route | Status | Evidence / gap |
|---|---|---|---|
| Landing | `/` | 2 | Public teaser from `GET /events`; footer link to `/certifications/verify` is a 404 (no index route) |
| Login / reset | `/login`, `/reset-password` | 1 | Field-error mapping, dev credentials gated from production bundle |
| Dashboard | `/dashboard` | 2 | All scopes, `scope: NONE` empty state. Monolithic (441 lines); no polling; `/dashboard` not invalidated by several mutations |
| Events list | `/events` | 1 | `GET /events/manage/list`, filters, pagination, empty/error |
| Event create/edit | `/events/new`, `/events/[id]/edit` | 1 | Full §4.1 zod validation, cover upload, locked-field explanations |
| Event detail | `/events/[id]` | 2 | Lifecycle, sessions, speakers, assignments, history, announcements. **928 lines**; edit offered on `COMPLETED` (server rejects); staff picker requires `user:read_dept` so an assignment-only organizer sees an empty list |
| Registrations review | `/events/[id]/registrations` | 2 | approve/reject/waitlist + CSV. No event/dashboard invalidation after review |
| Registration detail | `/registrations/[id]` | 2 | Ticket QR, reissue, payments, refunds, history. Cancel is unguarded, unconfirmed, and sends no reason; `certificate:read_self` has no UI here |
| Form builder | `/events/[id]/form` | 1 | Full CRUD, `field_has_answers` handled |
| Payments | `/events/[id]/payments` | 1 | Config + method accounts + queue; `currency` fixed to BDT |
| Payment review | `/payment-submissions/[id]` | 2 | verify/reject/resubmission/notes/under-review, `url: null` proof banner. Refund omits `submissionId` |
| Check-in | `/checkin` | 2 | Real `html5-qrcode`, rear camera, lock/de-dupe, per-code failures, teardown. **No route permission gate**; assumed response shape |
| Attendance | `/attendance`, `/attendance/[eventId]` | 2 | Roster + corrections. Manual check-in asks for a raw registration UUID; event query error never rendered |
| Venues | `/venues`, `/venues/[id]` | 2 | Catalogue CRUD present; soft delete unused; detail header read from the schedule payload |
| Venue requests | `/venues/requests`, `/events/[id]/venues` | 2 | Request → availability → approve/reject/cancel. No route gate on the approvals page; event-side invalidation incomplete |
| Committees | `/committees`, `/events/[id]/committees` | 2 | Tasks + membership. 732-line page; member picker same `user:read_dept` problem; members cannot update their own task from `/committees` |
| Feedback | `/events/[id]/feedback` | 1 | Builder + aggregate summary. Participant submission is mobile-only by design |
| Certificates | `/events/[id]/certificates` | 3 | Issue/revoke/reissue/download/verify wired. No self-service view (`certificate:read_self` unused); no bulk generate endpoint |
| Reports | `/reports`, `/events/[id]/reports` | 2 | Institution/department/event roll-ups, participants, CSV. **`/reports` renders a skeleton forever for `report:read_assigned`-only users** |
| Notifications | `/notifications` | 1 | List/read/read-all, bell polling |
| Users | `/users` | 2 | Provision (one-time password), status, password reset, role revoke. No profile edit (`updateUser` unused); no role grant (no catalog endpoint) |
| Departments / categories | `/departments`, `/categories` | 1 | CRUD + status; `department_in_use` surfaced |
| Verify | `/certifications/verify/[code]` | 1 | Public, minimal disclosure |
| Profile | `/profile` | 1 | Name/phone edit, password change forces re-login |

## 3. Cross-cutting defects (evidence)

1. `components/ui/dialog.jsx:100` — effect deps `[open, onClose]` + inline lambdas at every call site re-run the effect on each parent render, re-capturing the trigger from inside the modal; focus restore lands on a detached node.
2. `app/(dashboard)/reports/page.jsx` — when the user holds only `report:read_assigned`, both queries stay `enabled:false`, `isPending` stays true, and the card renders `SkeletonText` indefinitely.
3. `app/(dashboard)/events/[id]/page.jsx` — actions computed inline (`canSubmit`, `canApprove`, `editable`, …) duplicate the lifecycle table; `editable` includes `COMPLETED`, which `PATCH /events/{id}` refuses; Complete is offered before `endAt`.
4. `components/events/event-tabs.jsx` — all 11 tabs shown to every actor; six of them lead to `AccessDenied` for scanners/volunteers/committee members.
5. `app/(dashboard)/checkin/page.jsx`, `app/(dashboard)/venues/requests/page.jsx` — no route-level permission gate.
6. `components/layout/topbar.jsx:28-36` — `DrawerScrim` is a `<button aria-hidden="true" tabIndex={-1}>`: focusable inside an aria-hidden subtree.
7. `app/(dashboard)/registrations/[id]/page.jsx` — cancel has no confirmation, no reason, and no `registration:cancel_self` gate; review/cancel invalidate registration keys only, leaving `["event", id]` and `["dashboard"]` stale.
8. `components/ui/field.jsx` — error `role="alert"` re-announces on each keystroke; a `Field` without `htmlFor` emits an unassociated label.
9. `lib/permissions.js` — `ALL_PERMISSION_KEYS` is dead; nothing asserts the mirror matches `docs/API-REFERENCE.md §3`.
10. `lib/api/helpers.js` — `unwrapList` turns an empty/204 body into an empty list with no signal; `Idempotency-Key` parameters are never populated by callers.
11. Duplicated navigation registries: `NAV_GROUPS`, `MOBILE_TABS`, sidebar footer links, `TABS` in `event-tabs.jsx`; Payments gating differs between sidebar and tab bar.
12. Duplicated session-expiry handling in `lib/api.js` and `lib/auth-context.jsx`; redirect logic in both the auth context and the dashboard layout.

## 4. Reuse map (do not recreate)

Reuse: `Button`/`IconButton`, `Card`/`CardHeader`, `Badge`/`StatusBadge`, `Field`/`Input`/`Select`/`Textarea`/`Switch`, `DataTable`, `Dialog`/`ConfirmDialog`, `Toast`, `Segmented`/`SearchInput`/`Toolbar`, `Skeleton`/`SkeletonText`/`Spinner`, `EmptyState`/`ErrorState`/`AccessDenied`, `StatCard`, `CapacityMeter`, `PermissionGate`, `PageHeader`, `EventPicker`, `EventTabs`, `MotionProvider`/`FadeIn`/`Stagger`, `useAuthedQuery`, `queryKeys`, `format*`, `statusTone`, `toApiError`/`describeError`/`fieldErrors`.

Dead but useful (wire up, do not delete): `updateUser` (`PATCH /users/{id}`), `deleteVenue` (soft delete), `getVenue` (venue header), `getRegistrationCertificate` (self-service certificate), `listMyAttendance` (`GET /attendance/me`), `getDepartmentDashboard`/`getInstitutionDashboard`.

Categories 3/4 (partial / missing) that are implementable today:

- Permission-aware event tabs; route gates for check-in and venue approvals.
- Event action matrix in one tested module (`submit/approve/reject/publish/cancel/complete/archive/edit`) instead of per-page ternaries.
- Registration cancel with reason + confirmation + full invalidation.
- Self-service certificate read/download on the registration screen.
- User profile edit from `/users`.
- Venue soft delete and venue detail header.
- Public certificate verification index route.
- `canAll` on `usePermissions`; one permission surface for route gates.
- Tests for query-key shapes, the permission catalog, the event action matrix, and the API interceptors.

## 5. Requires backend support (documented in `FRONTEND_BACKEND_API_GAPS.md`)

Food distribution module, HOD approval stage, role catalog / role grant, bulk
certificate generation, notification email/push and ticket resend, assignment
types matching the requested operational roles, scoped user search for staff
pickers, audit-log read endpoint, venue department admin assignment, documented
check-in and attendance response shapes.

## 6. Architectural problems

| Problem | Location | Direction |
|---|---|---|
| Monolithic screens | `events/[id]` (928), `events/[id]/committees` (732), `users` (557), `dashboard` (441) | Extract cards/dialogs one at a time, no behaviour change |
| Permission logic in pages | event/registration/payment/certificate screens | Move lifecycle rules into `lib/event-actions.js` and `useEventPermissions` |
| Three nav registries + a fourth tab registry | layout + `event-tabs.jsx` | One registry; derive tab visibility from permissions/category |
| Two backdrop components | `aurora.jsx` vs `interactive-gradient.jsx` | Merge into one `Backdrop` with a variant |
| Raw `.btn`/`.skel`/`.card-h` outside primitives | 47 button, 8 skeleton, many card headers | Prefer primitives; avoid new one-off classes |
| CSS ownership | `app.css` overrides prototype | Keep app-only additions; delete dead prototype clusters in a separate pass |

## 7. Recommended order

1. P0 correctness: dialog focus, `/reports` skeleton, route gates, check-in gate, `DrawerScrim`, event action matrix + tested module, registration cancel, `/certifications/verify` index.
2. P1 completeness with existing endpoints: self-service certificate, user profile edit, venue soft delete + header, event-tabs filtering, permission `canAll`.
3. P2 structure: extract event-detail cards, dashboard tiles, users dialogs; one nav registry; query-key helpers and invalidation helpers.
4. P3 motion + design polish: adopt `FadeIn/Stagger` on dashboard/lists, tokens for springs, radius-token cleanup.
5. P4 tests: api interceptors, auth state machine, catalog parity, query keys, component tests (requires `jsdom` + `@testing-library/react`).
6. P5 backend-dependent features once contracts exist.

---

## 8. Delivered in this pass (2026-12-14)

Correctness and completeness fixes, each verified by lint, build and tests:

| Change | Files | Verification |
|---|---|---|
| Event lifecycle rules extracted to one tested module; edit no longer offered on `COMPLETED`; Complete only after `endAt`; registration window only while `PUBLISHED` | `lib/event-actions.js`, `app/(dashboard)/events/[id]/page.jsx`, `tests/event-actions.test.js` | 8 tests |
| Staff picker explains the `user:read_dept` requirement instead of rendering an empty select for assignment-only organizers | `app/(dashboard)/events/[id]/page.jsx` | manual |
| Event detail prints times in the event's own timezone and labels them accurately | `app/(dashboard)/events/[id]/page.jsx` | manual |
| `/reports` no longer hangs on a skeleton for `report:read_assigned`-only users; explicit denial otherwise | `app/(dashboard)/reports/page.jsx` | manual |
| Aggregate renderer flattens nested status maps (no `[object Object]`), humanizes camelCase, formats amounts | `lib/report-data.js`, `app/(dashboard)/reports/page.jsx`, `tests/report-data.test.js` | 5 tests |
| `canAll` added to `usePermissions`; `PermissionGate` uses it | `lib/auth-context.jsx`, `components/ui/permission-gate.jsx` | lint/build |
| Dialog focus restore fixed (effect depends on `open` only; `onClose` in a ref) | `components/ui/dialog.jsx` | lint |
| Route gates for `/checkin`, `/venues/requests`, `/attendance/[eventId]` | those pages | manual |
| Event tabs filtered by permission (no 403 dead-ends) | `components/events/event-tabs.jsx` | manual |
| Public `/certifications/verify` index added (footer link no longer 404) | `app/certifications/verify/page.jsx` | browser |
| Self-service certificate card (status, reference, PDF download, verify) on registration detail | `app/(dashboard)/registrations/[id]/page.jsx`, `lib/query-keys.js` | lint/build |
| Registration cancel now confirmed, accepts an optional reason, gated on `registration:cancel_self`, and invalidates event + dashboard | `app/(dashboard)/registrations/[id]/page.jsx` | lint/build |
| Drawer scrim is no longer a focusable `aria-hidden` button | `components/layout/topbar.jsx` | lint |
| Permission catalog parity test against `docs/PROJECT-CONTEXT.md §3.2`; query-key shape tests | `tests/permissions-catalog.test.js`, `tests/query-keys.test.js` | 7 tests |

Still open (next passes): extract the monolithic event-detail/committees/users
pages, user profile edit, venue soft delete + detail header, `/attendance/me`,
remaining a11y fixes (toast live regions, switch focus, table captions), motion
adoption on dashboard/lists, and the backend-dependent features in
`FRONTEND_BACKEND_API_GAPS.md`.

## 9. Delivered in the second pass (2026-12-14)

| Change | Files | Verification |
|---|---|---|
| **Fixed global stacking bug**: the fixed background layer used `z-index: 0` and painted over every static page heading, description, and meta row. It is now `-1`, restoring all page headers (dashboard, events, venues, reports, users, …) | `app/app.css` | browser |
| User profile edit (name/phone) inside the manage dialog via `PATCH /users/{id}` | `app/(dashboard)/users/page.jsx` | browser |
| Venue detail reads `GET /venues/{id}` for the header and offers soft delete with a 409-aware confirm | `app/(dashboard)/venues/[id]/page.jsx` | browser |
| Venue schedule 500 is contained: header still renders, bookings card shows a retryable error | same | browser |
| Toast provider: one live region, pauses on hover/focus, bounded queue, timers cleared on unmount | `components/ui/toast.jsx` | lint/build |
| Field: generated id fallback, single-child-safe cloning, polite error announcements | `components/ui/field.jsx` | lint/build |
| Drawer is a real modal: Escape closes, scroll locks, focus enters and returns, `aria-expanded`/`aria-controls`, page is `inert` | `app-shell.jsx`, `topbar.jsx` | lint/build |
| Splash announces its status; CardHeader is a real heading; switch/checkbox focus rings | `splash.jsx`, `card.jsx`, `app.css` | lint/build |
| One footer nav registry; mobile Payments gating matches the rail | `nav-items.js`, `sidebar.jsx` | lint/build |
| Tour tab only for Department Tour events; tabs remain permission-filtered | `event-tabs.jsx`, `events/[id]/page.jsx` | browser |
| Registration answers gated on `registration:read_participant_data` (or the owner) | `registrations/[id]/page.jsx` | lint/build |
| Cross-tab sign-out; base URL must end `/api/v1`; blob revocation deferred | `auth-context.jsx`, `token-store.js`, `env.js`, `download.js` | lint/build |
| Card components extracted from the 944-line event page | `components/events/session-card.jsx`, `speaker-card.jsx`, `events/[id]/page.jsx` | lint/build |
| Shared spring/duration tokens adopted by dialog, toast, sidebar, tabs | `lib/motion.js` + those components | lint/build |
| Dashboard refetches counts every 60s | `dashboard/page.jsx` | lint/build |

Remaining after this pass: extract the committees and users pages, `/attendance/me`
(needs a documented row shape), table captions, and the backend-blocked features.

## 10. Delivered in the third pass (2026-12-14)

| Change | Files | Verification |
|---|---|---|
| Event form no longer renders an empty Department control: the form uses the listed departments when the API allows it, otherwise `me.department`, preselects it and locks the field with an explanation | `components/events/event-form.jsx` | browser as HOD |
| Department fallback survives a cold reload (`me` resolving after mount) | same | browser |
| Replaced the native `<select>` with a themed listbox (glass menu, brand active row, check mark, keyboard navigation, Escape, click-outside, viewport-aware placement) | `components/ui/select.jsx`, `app/app.css`, `components/ui/field.jsx` | browser |
| All nine remaining raw `<select>` controls migrated (events sort, users role, attendance/payment/registration/report filters, certificate participant picker, event picker) | those pages/components | browser |
| Event-form selects moved to `Controller` so labels/errors stay associated and RHF values are controlled | `components/events/event-form.jsx` | browser |
| Added `event:hod_approve` / `event:hod_reject` to the permission mirror (backend exposes them; UI stage not built yet) | `lib/permissions.js` | catalog test |

## 11. Participant experience (fourth pass — superseded)

> **Superseded:** the participant web surface described below was removed in
> §12. The mobile app owns discovery, registration and self-service.

The web app is no longer staff-only: the same deployment now serves a public
participant surface beside the console.

| Area | Files | Notes |
|---|---|---|
| Public shell | `app/(public)/layout.jsx`, `components/public/public-header.jsx` | Sticky glass header with Discover / My registrations / Sign in or Dashboard; minimal footer with verification link |
| Discovery | `app/(public)/discover/page.jsx`, `components/public/event-card.jsx` | Public events from `GET /events`, debounced search, category chips, Upcoming/All-dates scope, server-driven capacity and registration state, load-more, skeleton/empty/error |
| Event detail | `app/(public)/discover/[id]/page.jsx` | Public `GET /events/{id}`; 404 renders a friendly not-available state; facts, registration window, contact, how-it-works |
| Registration | `components/public/registration-panel.jsx`, `lib/registration-answers.js` | Signed-out CTA with `?next=` return; existing-registration card; server window/approval state; dynamic form fields (text, textarea, number, date, select, multiselect, checkbox, file upload); idempotency key; payload tests |
| Navigation | `components/layout/nav-items.js`, landing, dashboard empty state | Discover is always available; Payments is staff-only again; mobile tabs are Home/Discover/New/Payments; student empty dashboard links to Discover |
| Login return-to | `app/(auth)/login/page.jsx`, `components/auth/login-form.jsx` | After sign-in the user returns to the page they came from instead of always the dashboard |
| SEO | `app/sitemap.js`, `app/robots.js` | `/discover` is indexable; certificate verification index included |

Design and UX: one consistent glass/clay language, no new color systems; large
calendar typography, quiet chips, 3/2/1 card columns, 44px+ targets, visible
focus rings, `aria-pressed` filters, labelled search, `aria-live` result count,
reduced-motion-safe transitions, and explicit loading/empty/error/closed/
already-registered states. Registration never computes eligibility: it renders
`derivedState` and lets the API reject illegal submissions.

Remaining participant work: payment instructions (blocked by the contract — see
`FRONTEND_BACKEND_API_GAPS.md` §21), calendar export, and event reminders.

## 12. Admin-first simplification (2026-12-17)

Direction: the web app is the admin/event-staff console; participant discovery
and self-service move to the mobile app. Workflow audit and resulting changes:

| Change | Files |
|---|---|
| `/` landing removed; `/` now redirects to `/login`, and `/discover` + `/discover/:path*` redirect to `/dashboard` | `next.config.mjs`, deleted `app/page.js`, `app/discover/**`, `app/(public)/layout.jsx` |
| Login always lands on `/dashboard` (`?next=` still honoured for same-origin paths); removed permission-based discover fallback and the logged-in login-page flash | `lib/auth-redirect.js`, `app/(auth)/login/page.jsx`, `tests/auth-redirect.test.js` |
| Participant web components removed: public header, discover board, event cards, teaser, registration panel, registration payload helper and its test | deleted `components/public/{discover-board,event-card,event-teaser,public-header,registration-panel}.jsx`, `lib/registration-answers.js`, `tests/registration-answers.test.js` |
| Navigation is admin-focused: no Discover, no self "My registrations"; mobile tab bar is Home/Events/New/Registrations/Payments; Registrations gated on staff scopes | `components/layout/nav-items.js` |
| `/registrations` repurposed as an event picker for staff (same pattern as payments/attendance/feedback/certificates), gated on `registration:read_dept` or `registration:read_assigned` | `app/(dashboard)/registrations/page.jsx` |
| Event-team dashboard (non-management accounts) drops the public discover board and self-registrations; shows assigned event roles, quick actions and notifications only | `components/dashboard/student-dashboard.jsx` |
| Fixed dead participant links found in the audit: notification event fallback → `/my-roles`; My roles empty state no longer links to Discover; certificate verification links point to `/login`; event visibility copy no longer references the removed Discover page; README no longer lists deleted venue-request routes | `app/(dashboard)/notifications/page.jsx`, `app/(dashboard)/my-roles/page.jsx`, `app/certifications/verify/**`, `app/(dashboard)/events/**`, `components/events/event-form.jsx`, `README.md` |
| SEO follows the remaining public surface: sitemap lists `/login` and `/certifications/verify`; robots allows only those and disallows the private console (including `/approvals` and `/my-roles`) | `app/sitemap.js`, `app/robots.js` |
| Docs updated for the admin-first workflow | `AGENTS.md`, `README.md`, this section |

Workflow audit notes: admin flow remains Login → Dashboard → Create event →
Submit → HOD approval → Super Admin approval → Publish → Registrations/Payments/
Check-in/Certificates/Reports, all permission-gated from `/auth/me`. The backend
was not modified; the mobile app will use the same `/api/v1` contracts.





