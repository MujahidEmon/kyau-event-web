# Frontend ⇄ Backend API Gaps

Every requested capability that cannot be implemented against the current
contract. Sources: `docs/API-REFERENCE.md` (implemented surface only),
`docs/PROJECT-CONTEXT.md`. A missing route here is **not** to be invented in the
client; the UI stays absent or explains the limitation.

Status key: **Blocker** (feature cannot exist), **Limit** (a lesser version
exists), **Shape** (implemented but undocumented response).

---

## 1. Food management (spec §H) — Blocker

No food endpoint exists in the catalog (`API-REFERENCE.md §2`). There is no
participant food eligibility, distribution, or history resource, and no
`FOOD_MANAGER` assignment type (`AssignmentType` in `PROJECT-CONTEXT.md §2` is
`ORGANIZER | PAYMENT_VERIFIER | COMMITTEE_LEAD | COMMITTEE_MEMBER | VOLUNTEER |
SCANNER`).

Needed: per-event food eligibility, `POST distribution` with idempotency,
distribution history, and an assignment that grants only those actions.

## 2. HOD approval stage (spec §B) — Blocker

Only Super Admin can approve/reject an event today
(`API-REFERENCE.md:94-95`, `PROJECT-CONTEXT.md §3.5`). There is no
"approve as HOD" transition, no per-department approver permission, and no
two-stage (HOD → Super Admin) approval state.

Needed: an approval stage/actor model or a department-scoped approval key and a
route for the HOD decision. Client-side work would be a fake workflow.

## 3. Event team roles (spec §C) — Limit

The client can assign `ORGANIZER`, `PAYMENT_VERIFIER`, `COMMITTEE_LEAD`,
`COMMITTEE_MEMBER`, `VOLUNTEER`, `SCANNER`
(`POST /events/{eventId}/assignments`, `API-REFERENCE.md:114-116`).

The requested operational roles do **not** exist as assignment types:
`EVENT_ORGANIZER` (≈ `ORGANIZER`), `ATTENDANCE_SCANNER` (≈ `SCANNER`),
`REGISTRATION_MANAGER`, `FOOD_MANAGER`, `FINANCE_MANAGER`,
`CERTIFICATE_MANAGER`, `VOLUNTEER_COORDINATOR`, `EVENT_STAFF`. Registration,
payment configuration, and certificate actions are currently bundled into the
`ORGANIZER` grant set (`PROJECT-CONTEXT.md §3.4`).

Needed: an assignment-type catalog with the intended names and their permission
grants (or an explicit confirmation that `ORGANIZER` is the operational role).

## 4. Role catalogue / role grant (spec §C, admin) — Limit

`POST /users/{id}/roles` requires a `roleId`, but no route lists roles
(`API-REFERENCE.md:611-614`). The UI can revoke a role and cannot grant one.

Needed: `GET /roles` (id, name, scopeType) or a server-side grant-by-name route.

## 5. Scoped participant search for staff pickers — Limit

`GET /users` requires `user:read_dept` (`API-REFERENCE.md:59`). An actor whose
only rights come from an event assignment (`event:assign_staff`,
`committee:manage`) does not hold it and receives `403`, so the staff/member
picker is empty and assignment cannot complete.

Needed: an event-scoped or assignment-scoped user lookup (e.g. by department,
`q`, role) granted together with `event:assign_staff` / `committee:manage`.

## 6. Check-in and attendance response shapes — Shape

`POST /events/{eventId}/attendance/check-in` has a documented request
(`{ token }`, `API-REFERENCE.md:164`) and error codes
(`:563-580`), but §5 response shapes stop at the ticket (`:518-528`).
The scanner renders `result.participant?.fullName`,
`result.registration?.user?.fullName`, `result.method`, `result.checkedInAt`.
Likewise `GET /events/{eventId}/attendance` rows are rendered with
`registration.user.fullName` and `isValid`, which are not documented.

Needed: add verified shapes to §5 for check-in success and attendance rows, or
the client should stop reading optional guesses.

## 7. Bulk certificate generation (spec §J) — Blocker

Certificates are issued one registration at a time:
`POST /registrations/{id}/certificate` (`API-REFERENCE.md:233`). There is no bulk
endpoint, no job status, and no ZIP/PDF pack.

The client can only offer per-participant issue; a "generate all" button would be
a client-side loop of N requests with partial-failure semantics the server does
not define. Needs a batch endpoint with per-item results.

## 8. Certificate ownership download — Available, client gap

`GET /registrations/{id}/certificate` and `GET /certificates/{id}/download`
exist (`:232`, `:235`) and are not used by the web UI today. This is a client
gap to close, not a backend gap (tracked in the audit).

## 9. Notification delivery and ticket resend (spec §K) — Blocker

Notifications are in-app only (`PROJECT-CONTEXT.md §11`); there is no email or
push, and no "resend ticket" endpoint. The UI must not claim delivery.

## 10. Venue department admin — Not implemented server-side

`POST /departments/{id}/admin` is explicitly **not implemented**
(`API-REFERENCE.md:73`). No UI.

## 11. Audit log screen — Blocker

`audit:read` exists as a permission key only; there is no HTTP endpoint
(`PROJECT-CONTEXT.md §3.2`, "catalog only"). No screen.

## 12. Tour group membership — Blocker

Tours expose itinerary and group create/delete only
(`API-REFERENCE.md:191-196`). No member assignment, no seat allocation. The UI
states this explicitly.

## 13. Department / institution CSV export — Limit

CSV export exists for event participants only
(`GET /events/{eventId}/reports/participants.csv`, `:254`, guard `report:export`).
There is no department or institution export.

## 14. Self-registration UI — Environment-dependent

`POST /auth/register` returns `501 feature_unavailable` unless the backend flag
`ALLOW_SELF_REGISTRATION=true` (`API-REFERENCE.md:49`). The web console is an
admin/organizer tool, so it does not offer registration; the endpoint should be
polled/exposed only if the flag is confirmed.

## 15. Refund payload — Verify

`POST /registrations/{id}/refunds` documents
`{ amount, reason, submissionId }` in §4.5. The client sends
`{ amount, reason }` (`components/payments/refund-panel.jsx`). Either the field is
optional in the implementation or the client is dropping it; confirm against the
live OpenAPI before tightening the client.

## 16. Payment totals and money precision — Shape

`verifiedAmount` may be `null` (`API-REFERENCE.md:250`). The client formats money
with `maximumFractionDigits: 0`, which hides paisa in review screens; the value
is authoritative but the UI loses precision.

## 17. Venue schedule crashes with 500 — Backend defect

`GET /venues/{id}/schedule` throws before doing any work:

```
TypeError: Cannot destructure property 'from' of 'req.validated.query' as it is undefined.
  at venueSchedule (venues.controller.js:19)
```

The route reaches `validateRequest` but the controller reads a query object that
no validator populated. Every request returns `500 internal_error`, so the venue
detail screen can only show the header (from `GET /venues/{id}`) plus an error
card for the bookings. Fix on the backend: either register the query validator
or default `req.validated.query` to `{}`.

## 18. Malformed base URL is now rejected at import time

`lib/env.js` requires `NEXT_PUBLIC_API_BASE_URL` to end with `/api/v1` and fails
loudly otherwise. This is a client guard, not an API change; deployments that
proxy the API under another prefix must align the contract or the guard.

## 19. `GET /departments` is denied to department-scoped actors — Contract mismatch

`docs/PROJECT-CONTEXT.md §3.3` grants `DEPT_ADMIN` the `department:read` key, but
with that exact token the route answers `403 forbidden` (verified against the
live API). The event form therefore cannot list departments for an HOD/faculty
organizer, even though `departmentId` is required by `POST /events`.

Client behavior: `components/events/event-form.jsx` falls back to
`/auth/me.department`, preselects it, and locks the control (an HOD can only
create events for their own department anyway).

Needed: either the route should accept the department-scoped `department:read`
grant, or a scoped listing (`GET /departments?mine=true`) should exist. The
fallback works only for accounts with a single `department`.

## 20. HOD approval endpoints exist but the reference is stale — Contract drift

The live OpenAPI includes:

- `POST /events/{id}/hod-approve` — `{ note? }`; moves a faculty submission to
  `PENDING_SUPER_ADMIN_APPROVAL`; self-approval returns
  `403 self_approval_forbidden`.
- `POST /events/{id}/hod-reject` — `{ reason }`.
- Permissions `event:hod_approve` / `event:hod_reject` (now mirrored in
  `lib/permissions.js`).

`docs/API-REFERENCE.md` does not list these routes, and the `Event.status` enum
in OpenAPI still omits `PENDING_SUPER_ADMIN_APPROVAL` even though the endpoint
description uses it. The UI does not surface the HOD stage yet; implementing it
requires confirming the status value that the event detail actually returns.

## 21. Participants cannot read payment instructions — Blocker for web payments

`GET /events/{eventId}/payment-config` is guarded by
`payment:configure | payment:read_assigned`. A student holds only
`payment:submit_self` / `payment:read_self`, and the route answers `403`
(verified). Public event payloads do not embed the fee or enabled methods, and
`GET /registrations/{id}` does not either.

Consequence: the participant web can register and show payment **status**, but it
cannot display the fee, the receiver numbers, or the instructions needed to
submit a proof. Payment submission itself (`POST /registrations/{id}/payments`)
needs `amount`, `receiverAccount`, `method`, and `reference`, all of which come
from the missing config.

Needed: a self-readable payment config (fee, methods, receiver accounts,
deadline, instructions) for events the caller is registered in, or the same
fields embedded in the registration payload.

## 22. Dev rate limit is 100 requests / 15 minutes per IP

The global limiter makes iterative public-page development and QA fail with
`429 rate_limited` after a handful of navigations (the UI handles it with a
retry state). Not a production defect, but worth raising in development or
documenting an allow-list for localhost.



---

## Client-side gaps that are **not** API gaps

- Public certificate verification index route (`/certifications/verify`).
- Self-service certificate download on `/registrations/[id]`.
- User profile edit (`PATCH /users/{id}` exists).
- Venue soft delete (`DELETE /venues/{id}` exists).
- `/attendance/me` screen (`GET /attendance/me` exists).
- Permission-filtered event tabs, route gates.
- Event action matrix and registration cancel confirmation.
