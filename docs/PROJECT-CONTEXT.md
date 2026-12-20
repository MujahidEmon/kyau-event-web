# Project Context — KYAU Event Web

This is the full working context for the frontend. It summarizes the backend that
already exists and the product rules the UI must respect. Endpoint-level detail
lives in [`API-REFERENCE.md`](./API-REFERENCE.md); build order lives in
[`WEB-BUILD-PLAN.md`](./WEB-BUILD-PLAN.md).

**Source of truth:** the backend repository `kyau-event-backend`. When this
document and the running API disagree, the API wins. The backend's OpenAPI
document is drift-guarded by its test suite, so `GET /api/v1/openapi.json` is the
authoritative machine contract.

---

## 1. What the system is

A university-wide event platform for Khwaja Yunus Ali University (KYAU). Three
clients share one REST API:

1. **Student mobile app** (React Native / Expo) — browse, register, pay, ticket.
2. **Admin & organizer web dashboard** — *this repository*.
3. **Backend REST API** — Express 5 + PostgreSQL + Prisma, `/api/v1`.

The web dashboard serves Super Admins, Department Admins (Heads of Department),
Faculty/Event Organizers, Committee leads/members, Volunteers, and Scanners. It
also lets staff act on participants' records, so every action is permission- and
scope-gated server-side.

Local layout:

```
kyau-event-management/
├─ kyau-event-backend/   # API (do not modify from this repo)
├─ kyau-event-web/       # this repository
└─ FULL_PROJECT_SETUP_GUIDE.md
```

### Core domain objects

Departments → Events → Registrations → Payments → Tickets → Attendance.
Around them: event categories, sessions/speakers, committees/tasks, venues and
room allocations, notifications/announcements, reports/dashboard, feedback,
certificates, media, audit log.

---

## 2. Running the backend locally (prerequisite)

From `kyau-event-backend`:

```bash
npm install
cp .env.example .env          # fill DATABASE_URL and JWT_ACCESS_SECRET
npx prisma migrate deploy
npm run prisma:seed           # 7 roles, 6 categories, 4 university-wide venues
npm run dev                   # http://localhost:4000
```

Useful facts:

- API base: `http://localhost:4000/api/v1`
- Swagger UI (development): `http://localhost:4000/api/v1/docs`
- OpenAPI JSON: `http://localhost:4000/api/v1/openapi.json`
- `CORS_ORIGINS` defaults to `http://localhost:3000,http://localhost:8081`; keep
  `http://localhost:3000` while developing this app.
- Rate limits: global 100 requests / 15 min per IP; login 5/min; refresh stricter.
  A `429` returns `code: "rate_limited"`.
- Media without Cloudinary credentials uses a **local-dev** storage provider and
  returns `url: null`; production refuses that path.

### There are no seeded users

The seed creates roles, categories, and venues only. `POST /users` requires an
existing Super Admin, so the first account must be created directly in the
database. From the backend root (PowerShell):

```powershell
node --env-file=.env --input-type=module -e 'import { PrismaClient } from "@prisma/client"; import bcrypt from "bcryptjs"; const prisma = new PrismaClient(); const email = "admin@kyau.edu.bd"; const password = "ChangeMe12345"; const passwordHash = await bcrypt.hash(password, 12); const user = await prisma.user.upsert({ where: { email }, update: { status: "ACTIVE" }, create: { fullName: "System Admin", email, passwordHash, status: "ACTIVE" } }); const role = await prisma.role.findUnique({ where: { name: "SUPER_ADMIN" } }); const existing = await prisma.userRole.findFirst({ where: { userId: user.id, roleId: role.id, departmentId: null } }); if (!existing) { await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } }); } console.log("Super admin ready:", email); await prisma.$disconnect();'
```

Then log in at `/login` with that email/password. Change the password
immediately. Departments are **not** seeded; a Super Admin must create them
before events can be authored.

---

## 3. Roles, scopes, and permissions

### 3.1 Roles

| Role | Scope | Meaning |
|---|---|---|
| `SUPER_ADMIN` | Global | Full administration, all departments, institution reports, venue approval, final event approval |
| `ADMIN` | Global | Central administration: create university-wide central events, assign their event staff and manage those central events only. No department-event access; department events stay with the HOD/department scope. No registration capability. |
| `DEPT_ADMIN` | Department | Department head (HOD): department users/events/reports, first-stage event approval, full department event operations (registrations, check-in, committees, certificates), payment configuration, venue requests |
| `FACULTY` | Department | Manage all events in their department: create/edit/submit, assign staff, registrations, check-in/attendance, committees, certificates, feedback, payment configuration, reports; sensitive post-approval edits re-open HOD approval and publishing remains HOD/Admin/Super Admin |
| `ORGANIZER` | Department + event assignment | Creates events for their department; operational rights come from an `ORGANIZER` assignment on a specific event |
| `STUDENT` | Self | Self-service: browse, register, pay, ticket, certificate, feedback |
| `COMMITTEE_MEMBER` | Event | Only committee-scoped rights; never event administration |
| `VOLUNTEER` | Event | Assigned tasks only |
| `GUEST` | Self | Optional external participant; same self-service keys as student |

Authorization is **role × department × event assignment**, deny by default.
Three grant channels are unioned:

1. Role grants, at global or department scope.
2. Event assignments (`event_assignments`), scoped to one event.
3. Committee membership (lead/member), scoped to that committee.

### 3.2 Permission keys (the only thing the UI should gate on)

`GET /auth/me` returns `data.permissions: string[]` — the caller's effective
keys. `SUPER_ADMIN` resolves to `*` server-side and receives the full list.

| Resource | Keys |
|---|---|
| user | `read_self`, `update_self`, `read_dept`, `read_any`, `create`, `update`, `deactivate`, `assign_role` |
| department | `read`, `create`, `update`, `deactivate`, `manage_admin` |
| category | `read`, `create`, `update`, `deactivate` |
| event | `create`, `update_draft`, `update`, `submit`, `hod_approve`, `hod_reject`, `approve`, `reject`, `publish`, `cancel`, `complete`, `archive`, `read_public`, `read_assigned`, `read_dept`, `read_any`, `assign_staff` |
| venue | `read`, `manage`, `request`, `approve`, `cancel`, `read_allocations` |
| registration | `create_self`, `read_self`, `cancel_self`, `read_assigned`, `read_dept`, `read_participant_data`, `approve`, `reject`, `waitlist`, `export` |
| payment | `submit_self`, `read_self`, `read_assigned`, `configure`, `verify`, `reject`, `request_resubmission`, `add_note`, `read_proof` |
| attendance | `checkin`, `manual_checkin`, `correct`, `read_assigned` |
| committee | `read_assigned`, `manage`, `manage_tasks`, `update_own_task` |
| report | `read_assigned`, `read_dept`, `read_any`, `export` |
| audit | `read` (catalog only; **no HTTP endpoint**) |
| certificate | `issue`, `revoke`, `read_self` |
| feedback | `submit_self`, `read_summary` |
| food | `read`, `manage` |
| volunteer | `manage` |

Keys are literal strings. There is no wildcard returned except the server-side
`*` for Super Admin; do not implement client wildcard logic beyond treating `*`
as "all".

### 3.3 Default role grants (backend constants)

**SUPER_ADMIN:** `*` (global).

**DEPT_ADMIN** (department scope): `user:read_dept`, `user:update`,
`user:deactivate`, `department:read`, `event:create`, `event:update_draft`,
`event:update`, `event:submit`, `event:publish`, `event:cancel`,
`event:complete`, `event:archive`, `event:read_dept`, `event:assign_staff`,
`venue:read`, `venue:request`, `venue:cancel`, `venue:read_allocations`,
`registration:read_dept`, `registration:read_participant_data`,
`registration:approve`, `registration:reject`, `registration:waitlist`,
`registration:export`, `payment:configure`, `attendance:correct`,
`attendance:read_assigned`, `committee:manage`, `committee:manage_tasks`,
`committee:read_assigned`, `report:read_assigned`, `report:read_dept`,
`report:export`, `feedback:read_summary`, `certificate:issue`,
`certificate:revoke`.

Intentionally **not** granted: `user:create`, `user:assign_role` (D-H),
`event:approve`/`event:reject` (D-5), payment verification/read/proof (D-F),
`venue:approve`.

**ORGANIZER** (department scope): `event:create`, `event:update_draft`,
`event:update`, `event:submit`, `event:read_dept`. Operational rights
(registrations, payments, attendance) never come from the role — only from an
event assignment.

**STUDENT / GUEST** (self): `user:read_self`, `user:update_self`,
`registration:create_self`, `registration:read_self`, `registration:cancel_self`,
`payment:submit_self`, `payment:read_self`, `certificate:read_self`,
`feedback:submit_self`, `venue:read`.

**COMMITTEE_MEMBER / VOLUNTEER:** no role grants. Rights come from event
assignments and committee membership.

### 3.4 Event assignment grants

Assignments are created by someone with `event:assign_staff` via
`POST /events/{eventId}/assignments`. They apply to **one event only**.

| Assignment type | Notable grants |
|---|---|
| `ORGANIZER` | event update/submit/cancel/complete/archive, `event:read_assigned`, `event:assign_staff`, registration read/approve/reject/waitlist/export, `payment:configure`, `payment:read_assigned`, `payment:add_note`, `attendance:checkin`, `attendance:manual_checkin`, `attendance:correct`, `attendance:read_assigned`, committee manage, `report:read_assigned`, `report:export`, `feedback:read_summary`, `certificate:issue`/`revoke`, venue read/allocations |
| `PAYMENT_VERIFIER` | `payment:read_assigned`, `payment:verify`, `payment:reject`, `payment:request_resubmission`, `payment:add_note`, `payment:read_proof` |
| `SCANNER` | `attendance:checkin`, `attendance:manual_checkin`, `attendance:read_assigned` |
| `COMMITTEE_LEAD` | `committee:read_assigned`, `committee:manage_tasks`, `committee:update_own_task`, `attendance:read_assigned` |
| `COMMITTEE_MEMBER` | `committee:read_assigned`, `committee:update_own_task` |
| `VOLUNTEER` | `committee:update_own_task` |

Committee membership adds `LEAD` → `committee:read_assigned`,
`committee:manage_tasks`, `committee:update_own_task`; `MEMBER` →
`committee:read_assigned`, `committee:update_own_task`.

### 3.5 Effective authorization behavior the UI must expect

- A Department Admin is **not** an event approver and **not** a payment verifier
  today.
- Only Super Admin can approve/reject events (D-5) and approve venue requests.
- Organizers cannot publish events; only `event:publish` holders (DEPT_ADMIN,
  Super Admin) can.
- Assigned organizers can read/manage only their assigned events.
- Committee membership never grants event administration.

---

## 4. Backend architecture and modules

Modular monolith, one Express 5 app, one PostgreSQL database, layered as
`routes → middlewares → controller → service → Prisma`, with one response
envelope and centralized error handling.

| Module | Responsibility |
|---|---|
| auth | Login, refresh rotation + reuse detection, logout, `/me`, password change/reset, register (opt-in) |
| access-control | Permission catalog, principal resolution, scope checks (no routes) |
| users | Profile, scoped listing, provisioning, status, role assignment, admin password reset |
| departments | CRUD, status, department scoping |
| event-categories | The six approved categories |
| events | Events, lifecycle transitions, sessions, speakers, staff assignments, registration window |
| registrations | Self-registration, custom forms, approval/rejection/waitlist/cancel, history |
| payments | Per-event config, method accounts, submissions, review decisions |
| attendance | Tickets, QR check-in, manual check-in, corrections |
| venues | Room catalogue, allocation request/approval with overlap-proof bookings |
| committees | Committees, members, tasks |
| tours | Tour extension of a Department Tour event |
| notifications | In-app notifications and event announcements |
| reports | Event/department/institution aggregates, participant lists, CSV |
| dashboard | Role-aware overview and rollups |
| feedback | Per-event form, submission, aggregate summary |
| certificates | Config, issue/revoke/reissue, PDF, public verification |
| media | Private uploads and authorized access |
| audit-logs | Append-only audit writer (no read API) |

---

## 5. Data model (Prisma)

All ids are UUIDs; all timestamps are `timestamptz` (UTC). Money is
`Decimal(12,2)`, currency fixed to BDT.

### Enums

- `UserStatus`: `PENDING | ACTIVE | INACTIVE`
- `DepartmentStatus`: `ACTIVE | INACTIVE`
- `RoleScope`: `GLOBAL | DEPARTMENT | EVENT | SELF`
- `AssignmentType`: `ORGANIZER | PAYMENT_VERIFIER | COMMITTEE_LEAD | COMMITTEE_MEMBER | VOLUNTEER | SCANNER`
- `EventStatus`: `DRAFT | SUBMITTED | APPROVED | REJECTED | PUBLISHED | CANCELLED | COMPLETED | ARCHIVED`
- `EventVisibility`: `PUBLIC | PRIVATE`
- `EventAudience`: `UNIVERSITY | DEPARTMENT | DEPARTMENT_AND_GUESTS`
- `FieldType`: `TEXT | TEXTAREA | NUMBER | DATE | SELECT | MULTISELECT | CHECKBOX | FILE`
- `RegistrationStatus`: `PENDING | APPROVED | CONFIRMED | REJECTED | WAITLISTED | CANCELLED | WITHDRAWN`
- `PaymentStatus`: `UNPAID | WAIVED | SUBMITTED | UNDER_REVIEW | VERIFIED | REJECTED | RESUBMISSION_REQUIRED`
- `PaymentMethod`: `BKASH | NAGAD | ROCKET | OTHER_MFS | BANK`
- `ReviewDecision`: `VERIFY | REJECT | REQUEST_RESUBMISSION`
- `TicketStatus`: `ACTIVE | REVOKED | USED`
- `AttendanceMethod`: `QR | MANUAL`
- `CommitteeType`: `ORGANIZING | REGISTRATION | TRANSPORT | FINANCE | HOSPITALITY | DISCIPLINE | MEDIA | DECORATION | TECHNICAL | RECEPTION | CULTURAL | VOLUNTEER`
- `TaskStatus`: `TODO | IN_PROGRESS | BLOCKED | DONE`
- `MediaPurpose`: `EVENT_COVER | PAYMENT_PROOF | REGISTRATION_DOCUMENT | SPEAKER_PHOTO | OTHER`
- `CertificateStatus`: `ACTIVE | REVOKED`
- `FeedbackQuestionType`: `RATING | TEXT | SINGLE_CHOICE | MULTI_CHOICE`
- `VenueStatus`: `ACTIVE | INACTIVE`
- `VenueAllocationStatus`: `PENDING | APPROVED | REJECTED | CANCELLED`

### Key models and fields

**Department:** `id`, `name` (unique), `code` (unique), `status`.

**User:** `id`, `fullName`, `email` (case-insensitive unique), `studentId?`
(unique), `phone?`, `passwordHash`, `departmentId?`, `status`, `tokenVersion`,
`lastLoginAt?`.

**UserRole:** `userId`, `roleId`, `departmentId?` (null = global grant).

**EventAssignment:** `eventId`, `userId`, `assignmentType`,
`permissionsOverride?`; unique per `(event, user, type)`.

**EventCategory:** `name`, `slug`, `isActive`, `displayOrder`. The six approved
categories are Seminar, Workshop, Conference, Training Session, Department Tour,
Cultural Program.

**Venue:** `name`, `location?`, `capacity?`, `description?`, `departmentId?`
(null = university-wide), `status`.

**VenueAllocation:** `venueId`, `eventId`, `departmentId`, `requestedById`,
`status`, `startAt`, `endAt`, `purpose?`, `reviewedById?`, `reviewedAt?`,
`reviewNote?`.

**Event:** `title`, `slug` (unique), `description`, `categoryId`,
`departmentId`, `createdById`, `status`, `visibility`, `audience`, `venue?`
(free text), `venueId?` (managed room), `timezone` (default `Asia/Dhaka`),
`startAt`, `endAt`, `registrationOpenAt`, `registrationCloseAt`, `capacity`,
`registeredCount`, `requiresApproval`, `allowWaitlist`, `coverMediaId?`,
`contactEmail?`, `contactPhone?`, `approvedById?`, `approvedAt?`, `publishedAt?`.

**EventStatusHistory:** `eventId`, `fromStatus?`, `toStatus`, `actorId`, `reason?`.

**EventSession:** `eventId`, `title`, `description?`, `startAt`, `endAt`,
`venue?`, `orderIndex`.

**Speaker / EventSpeaker:** speaker profile fields (`name`, `designation?`,
`organization?`, `bio?`, `photoMediaId?`) linked to an event and optionally a
session. Unique per `(event, speaker)`.

**RegistrationFormField:** `eventId`, `label`, `fieldType`, `isRequired`,
`options?` (string array for select fields), `orderIndex`.

**Registration:** `eventId`, `userId`, `status`, `paymentStatus`,
`registeredAt`, `confirmedAt?`, `cancelledAt?`. At most one active registration
per `(event, user)`.

**RegistrationAnswer:** `registrationId`, `formFieldId`, `value?`, `valueJson?`.

**RegistrationDocument:** `registrationId`, `mediaId`, `documentType?`.

**RegistrationStatusHistory:** registration, from/to status, actor?, reason?.

**EventPaymentConfig:** one per event — `isPaid`, `feeAmount`, `currency` (BDT),
`paymentDeadline?`, `proofRequired`, `instructions?`.

**PaymentMethodAccount:** `configId`, `method`, `receiverAccount`, `accountType?`,
`isEnabled`, `instructions?`; unique per `(config, method)`.

**PaymentSubmission:** `registrationId`, `method`, `amount`, `senderAccount?`,
`receiverAccount?`, `referenceRaw`, `referenceNormalized`, `paidAt?`,
`proofMediaId?`, `note?`, `status`, `submittedAt`, `reviewedAt?`. Append-only.
References globally unique per `(method, referenceNormalized)` excluding
`REJECTED`.

**PaymentReview:** `submissionId`, `reviewerId`, `decision`, `reason?`, `note?`.

**Ticket:** `registrationId`, `eventId`, `tokenHash` (unique; only the hash is
stored), `status`, `issuedAt`, `usedAt?`, `usedById?`, `revokedAt?`,
`reissuedFromId?`. At most one `ACTIVE` ticket per registration.

**AttendanceRecord:** `registrationId` (unique), `eventId`, `method`,
`checkedInById`, `checkedInAt`.

**AttendanceCorrection:** `attendanceId?` (nullable so undo history survives),
`correctionType`, `reason`, `actorId`, `eventId`, `registrationId`, `snapshot?`.

**MediaAsset:** `ownerUserId`, `purpose`, `cloudinaryPublicId`, `resourceType`,
`format?`, `bytes`, `isPrivate`.

**Committee:** `eventId`, `type`, `name?`, `description?`.
**CommitteeMember:** `committeeId`, `userId`, `roleInCommittee` (`LEAD|MEMBER`).
**CommitteeTask:** `committeeId`, `title`, `description?`, `assigneeId?`,
`dueAt?`, `status`, `notes?`.

**TourDetails:** `eventId` (unique), `destination`, `description?`,
`consentRequired`, `supervisorName?`, `supervisorContact?`.
**TourItineraryItem:** `tourId`, `orderIndex`, `startAt?`, `activity`, `location?`.
**TourGroup:** `tourId`, `name`, `capacity?`, `vehicleInfo?`.

**Notification:** `userId`, `type`, `title`, `body`, `data?`, `readAt?`.
**Announcement:** `eventId`, `title`, `body`, `createdById`.

**EventCertificateConfig:** `eventId` (unique), `enabled`, `title`,
`bodyTemplate?`, `minAttendancePercentage`.
**Certificate:** `registrationId`, `eventId`, `certificateNumber` (unique),
`verificationCode` (unique), `status`, `recipientName`, `eventTitle`, `issuedAt`,
`issuedById?`, `revokedAt?`, `revokedReason?`, `reissuedFromId?`.

**EventFeedbackForm:** `eventId` (unique), `isEnabled`.
**FeedbackQuestion:** `formId`, `label`, `questionType`, `options?`, `isRequired`,
`orderIndex`.
**FeedbackSubmission:** one per registration (`registrationId` unique), `userId`.
**FeedbackAnswer:** `submissionId`, `questionId`, `rating?`, `value?`, `valueJson?`.

---

## 6. Authentication and sessions

| | Access token | Refresh token |
|---|---|---|
| Format | JWT HS256, `iss: kyau-event-api`, `aud: kyau-event-clients` | Opaque 48-byte random |
| Claims | `sub`, `tv` only — **no roles or permissions** | none; it is a lookup key |
| Lifetime | `JWT_ACCESS_TTL`, default 15m | `JWT_REFRESH_TTL`, default 7d |
| Server storage | none | SHA-256 hash only |

- `POST /auth/login` accepts **exactly one** of `email` or `studentId`, plus
  `password` (8–128). Failure is always `401` with `Invalid credentials`.
- Every request reloads roles and grants from the database. A role change or
  deactivation takes effect on the next request. `tokenVersion` is checked on
  every access token; bumping it invalidates all live access tokens.
- `POST /auth/refresh` rotates the refresh token. Reuse of a rotated token
  revokes the whole family and returns `409 refresh_token_reused`. The client
  must implement single-flight refresh.
- `POST /auth/logout` (Bearer, optional `{refreshToken}`) → `204`.
- `POST /auth/password/change` → `204`, bumps `tokenVersion`; force re-login.
- Password reset is **admin-issued**:
  `POST /users/{id}/password-reset` → `{ token, expiresAt }` (1 hour), delivered
  out of band; the target completes it with `POST /auth/password/reset`
  (`{ token, newPassword }`). Email-based forgot returns `501`.
- Self-registration is opt-in (`ALLOW_SELF_REGISTRATION=true`). It creates a
  `PENDING` student who cannot act until an administrator activates the account.
  Do not assume `POST /auth/register` exists.

Client storage: this app should follow the documented Option A for phase 1 —
access token in memory, refresh token in `localStorage`, `tokenStore.hydrate()`
on boot — and keep token access behind one module so a BFF/httpOnly-cookie
upgrade is a localized change. See `docs/reference/DASHBOARD-NEXTJS.md` §4.

---

## 7. HTTP conventions

### Envelope

Success: `{ success: true, message, data, meta }`.
Error: `{ success: false, message, code?, errors? }`.
`204` responses have **no body**. `meta` on lists is
`{ page, limit, total, totalPages }`; notifications add `unread`.

### Status codes

| Code | Meaning | UI behavior |
|---|---|---|
| 200/201/204 | success | update cache, toast |
| 400 | Zod validation | map `errors[].field` to the form |
| 401 | missing/expired/revoked | refresh once, else log out |
| 403 | no capability | hide/disable the action; "not permitted" |
| 404 | missing **or outside scope** | "not found / not available to you" |
| 409 | duplicate or illegal transition | show `message`, refetch |
| 422 | business rule rejected | show `message` inline |
| 429 | rate limited | back off, show retry hint |
| 501 | feature unavailable | do not offer the action |
| 500 | unexpected | generic message, never show a stack |

### Pagination and sorting

`page` (1-based), `limit` (default 20, max 100). `sort` uses an allow-list per
endpoint; `-field` means descending; unknown fields return `400 invalid_sort`.
Do not pass arbitrary sort fields.

### Idempotency

`Idempotency-Key` is accepted on registration create and payment submit. Reuse
with the same payload replays the result; a different payload returns `409`.

---

## 8. State machines (legal moves only)

The server rejects anything not listed with `409 invalid_transition` (or `422`
for business-rule failures). The UI should render only legal actions and still
handle rejections.

### Event

| From | Action | To | Who |
|---|---|---|---|
| DRAFT / REJECTED | submit | SUBMITTED | `event:submit` |
| SUBMITTED | approve | APPROVED | `event:approve` (Super Admin today) |
| SUBMITTED | reject | REJECTED | `event:reject` (Super Admin today) |
| APPROVED | publish | PUBLISHED | `event:publish` (Dept Admin, Super Admin) |
| DRAFT / SUBMITTED / PUBLISHED | cancel | CANCELLED | `event:cancel` |
| PUBLISHED | complete | COMPLETED | `event:complete`, only after `endAt` |
| COMPLETED / CANCELLED | archive | ARCHIVED | `event:archive` |

`REJECTED → submit` is legal. `DRAFT → PUBLISHED`, `PUBLISHED → DRAFT`,
`ARCHIVED → anything` are not. Derived (not stored) state for published events:
`derivedState.registrationOpen`, `derivedState.ongoing`.

Publishing requires title, description, a location (free-text `venue` or managed
`venueId`), and `endAt` in the future. If `venueId` is set, a matching APPROVED
allocation is required (`422 venue_not_approved`).

Cancelling an event revokes tickets and cancels active registrations in the same
transaction, and notifies participants after commit.

### Registration

| From | Action | To |
|---|---|---|
| (none) | register, `requiresApproval=false` | APPROVED (auto) |
| (none) | register, `requiresApproval=true` | PENDING |
| (none) | register, capacity full + waitlist enabled | WAITLISTED |
| PENDING / WAITLISTED | approve | APPROVED |
| PENDING / WAITLISTED | reject | REJECTED |
| PENDING | waitlist | WAITLISTED |
| APPROVED | system confirm | CONFIRMED |
| PENDING / APPROVED / CONFIRMED | cancel (self) | CANCELLED |
| APPROVED / CONFIRMED | withdraw | WITHDRAWN |

Capacity-holding statuses: `PENDING`, `APPROVED`, `CONFIRMED`. `WAITLISTED` does
not hold a slot. Approving a waitlisted registration must claim a slot.

**Confirmation predicate (the most important invariant):**

```
CONFIRMED  ⇔  status ∈ {APPROVED, CONFIRMED}
              AND paymentStatus ∈ {VERIFIED, WAIVED}
```

Payment verification alone must not confirm a registration awaiting approval;
approval alone must not confirm an unpaid registration. `CONFIRMED` is the only
state that can hold a ticket.

### Payment

`UNPAID → SUBMITTED → UNDER_REVIEW → VERIFIED | REJECTED |
RESUBMISSION_REQUIRED`. Free events start at `WAIVED` and never enter review.
`REJECTED`/`RESUBMISSION_REQUIRED` may submit a **new** submission; prior rows and
decisions are preserved.

### Ticket

`ACTIVE → USED` on check-in; `ACTIVE → REVOKED` on cancel/reissue; reissue
creates a new `ACTIVE` row and preserves the chain. Only `CONFIRMED`
registrations get tickets.

### Attendance

Event-wide only. Check-in window: `startAt − 2h` to `endAt`, and only while the
event is `PUBLISHED` or `COMPLETED`. `UNDO` deletes the attendance row and
resets the ticket's `usedAt`/`usedById`; corrections are append-only.

### Venue allocation

Venue approval workflow is **removed**. Venues are managed by the Super Admin (add / edit / remove). An event selects a managed venue via `venueId`; when the event is **approved**, the venue is booked automatically for the event window. Publishing does not require a separate venue approval. Cancelling or re-opening approval releases the booking; overlapping automatic bookings are rejected (`409 venue_unavailable`).

---

## 9. Core workflows

### 9.1 Register for an event

1. `GET /events/{id}` → read `requiresApproval`, `derivedState`, capacity.
2. `GET /events/{id}/registration-form-fields` → render custom fields.
3. `POST /events/{eventId}/registrations` with
   `{ answers: [{ formFieldId, value | valueJson }], documentMediaIds: [] }`.
   The participant is derived from the token — never send `userId`.
4. Free + `requiresApproval=false` → `CONFIRMED` + ticket immediately.
5. Paid → `paymentStatus: "UNPAID"`, status `APPROVED`/`PENDING` until payment is
   verified.
6. Handle `409 duplicate_registration`, `422 capacity_exceeded` /
   `422 registration_closed`, `422 invalid_form`.

### 9.2 Submit a manual payment

1. `GET /events/{id}/payment-config` → fee, methods, `proofRequired`, deadline.
2. `POST /media/uploads` (`file`, `purpose=PAYMENT_PROOF`) → media id.
3. `POST /registrations/{id}/payments` with
   `{ method, amount, senderAccount?, receiverAccount?, reference, paidAt?, proofMediaId?, note? }`.
4. Amount must equal the configured fee (`422 amount_mismatch`). `reference` is
   normalized and globally unique (`409 duplicate_payment_reference`).
5. There is no gateway: the status becomes `SUBMITTED`; a human reviews it.

### 9.3 Verify a payment

Assigned `PAYMENT_VERIFIER` only.

```
GET  /events/{eventId}/payment-submissions?status=SUBMITTED
GET  /payment-submissions/{id}
GET  /payment-submissions/{id}/proof        # metadata; url may be null
POST /payment-submissions/{id}/verify
POST /payment-submissions/{id}/reject               { reason }
POST /payment-submissions/{id}/request-resubmission { reason }
POST /payment-submissions/{id}/notes                { note }
POST /payment-submissions/{id}/under-review
GET  /payment-submissions/{id}/reviews
```

Verifying cascades registration confirmation **only** when the registration is
already approved; the cascade issues the ticket in the same transaction.

### 9.4 Ticket and check-in

- `GET /registrations/{id}/ticket` → `{ ticketId, eventId, registrationId, status,
  token, qrPayload, issuedAt }`. Each call **refreshes** the active token, so old
  screenshots stop working. Only the owner may call it; `409` unless the
  registration is `CONFIRMED`.
- `POST /events/{eventId}/attendance/check-in` `{ token }` — assigned
  `SCANNER`/`ORGANIZER` only. Minimal response:
  `{ attendanceId, registrationId, participantName, eventId, method, checkedInAt, status }`.
- `POST /events/{eventId}/attendance/manual` `{ registrationId, reason }`.
- Errors: `404 ticket_invalid` (unknown or another event), `409 ticket_revoked`,
  `409 ticket_already_used`, `409 registration_not_confirmed`,
  `422 checkin_window_closed`, `422 event_not_checkinable`, `403` for unassigned
  staff.
- `POST /attendance/{id}/corrections` `{ correctionType: "UNDO"|"REINSTATE"|"EDIT", reason }`.

### 9.5 Venue request and approval

1. Super Admin adds rooms (`POST /venues`); four university-wide rooms are seeded.
2. The Head of Department opens the event and requests a room:
   `POST /events/{eventId}/allocations` `{ venueId, startAt?, endAt?, purpose? }`
   (window defaults to the event window). Overlaps return `409`.
3. Super Admin reviews `GET /venue-allocations?status=PENDING`, then
   `POST /venue-allocations/{id}/approve` (optional note) or `/reject`
   (note required).
4. Approval marks the room booked and sets `events.venueId`. Cancellation frees
   the room and clears `venueId` if no other approved allocation remains.
5. `GET /venues?availableFrom=&availableTo=` filters rooms with no overlapping
   approved booking; every venue row carries `booked` and `nextBooking`.

### 9.6 Feedback

- `GET /events/{eventId}/feedback-form` → questions.
- `POST /events/{eventId}/feedback` `{ answers: [{ questionId, rating?|value?|valueJson? }] }`
  — confirmed participants only, one submission per registration.
- `GET /events/{eventId}/feedback/summary` — aggregates only, no identities.

### 9.7 Certificates

- `GET/PUT /events/{eventId}/certificate-config` (`enabled`, `title`,
  `bodyTemplate?`, `minAttendancePercentage`).
- `POST /registrations/{id}/certificate` — issue (eligibility enforced).
- `GET /registrations/{id}/certificate` — owner or staff in scope.
- `GET /certificates/{id}/download` — PDF (Bearer required; fetch as a blob).
- Public verification: `GET /certificates/verify/{code}` (no auth).
- `POST /certificates/{id}/revoke` `{ reason }`, `POST /certificates/{id}/reissue`.

### 9.8 Reports and dashboard

`GET /dashboard` returns the caller's scoped overview:

```json
{
  "scope": "INSTITUTION | DEPARTMENTS | EVENTS | NONE",
  "events": { "total": 0, "byStatus": { "DRAFT": 0 } },
  "registrations": { "total": 0, "byStatus": { "PENDING": 0 } },
  "payments": { "byStatus": { "SUBMITTED": 0 }, "verifiedAmount": "0" },
  "attendance": { "attended": 0, "confirmedRegistrations": 0, "percentage": 0 },
  "upcomingEvents": [],
  "departments": null
}
```

- Students/self-service users get `scope: "NONE"` with empty stats — render an
  empty overview, not an error.
- `verifiedAmount` is `null` when the caller may not read event payments; render
  "—", never `0`.
- `GET /dashboard/departments/{departmentId}` and
  `GET /dashboard/institution` are explicit rollups.
- Event reports: `/events/{id}/reports/{summary|registrations|payments|attendance|committees|participants|participants.csv}`.
- Department/institution: `/reports/departments/{id}/summary`,
  `/reports/institution/summary`.
- CSV export is `text/csv`, capped at 10 000 rows, with
  `X-Export-Truncated: true|false`. Download as a blob (the endpoint requires the
  Bearer header).

### 9.9 Media

`POST /media/uploads` is multipart with `file` and `purpose`. JPEG/PNG/WebP/PDF,
max 5 MB. Stored privately; the response has no public URL. `GET /media/{id}` is
owner-only metadata. Payment proofs are read through
`GET /payment-submissions/{id}/proof`; the response may return `url: null` plus
metadata when managed storage is unavailable. Staff proof access is audited.

---

## 10. Notifications

In-app only — no push/FCM. Poll `GET /notifications` or refetch on window focus.
`meta.unread` counts unread items. Emitted after commit on registration
approval/rejection, payment decisions, announcements, and event/committee role
assignment or removal (`EVENT_ASSIGNMENT`, payload includes `eventId` and
`roleLabel`). `POST /notifications/read-all` and `PATCH /notifications/{id}/read`
return `204`/`200` and never another user's row (404).

---

## 11. Feature status — what the web may promise

### Implemented

Auth (login/refresh/logout/change/admin reset), users, departments, categories,
events + lifecycle + sessions/speakers + assignments, venues and room allocation,
registrations + custom forms + waitlist, payments + manual review,
tickets, QR/manual attendance + corrections, committees/tasks, tours
(foundation), notifications/announcements, reports + CSV, dashboard, feedback,
certificates (PDF + public verification), media, OpenAPI.

### Partial — design the UI around the limitation

| Area | Limitation |
|---|---|
| Tours | One supervisor only; no per-participant group membership or seat allocation |
| Notifications | In-app only; no push; no admin cross-user read endpoint |
| Feedback | No anonymous submissions; free-text answers counted, not shown verbatim |
| Certificates | PDF uses built-in Helvetica only (no embedded images/fonts) |
| Committee tasks | No attachments, history, or assignment notifications |
| Refresh tokens | No device list or absolute session cap |
| Event approval | Super Admin only (D-5 unresolved) |
| Rate limiting | Per-process unless Redis is configured |

### Not available — do not build UI that claims it

| Feature | Reality |
|---|---|
| Email password reset | `POST /auth/password/forgot` → `501` |
| Session-level attendance | Event-wide only |
| Push notifications | Not implemented |
| Audit log screen | No read endpoint (access-control has `audit:read` in the catalog but no route) |
| Settings screen | No backend endpoint |
| Self-registration UI | Only if the backend enables `ALLOW_SELF_REGISTRATION`; accounts are `PENDING` until activation |
| Department seed | No departments are seeded; Super Admin creates them |
| Guests | `GUEST` role exists, but external guest support is an open product decision (D-11) |
| Unlimited capacity | Capacity is an integer; `0` yields no slots. There is no `null`/unlimited value |
| Payment gateway | Never. Manual MFS/bank transfer + human verification only |

---

## 12. Traps worth memorizing

1. `403` vs `404`: no capability → 403; outside scope → 404. Both mean "can't".
2. Refresh is single-flight or the session family is revoked.
3. Don't trust JWT claims for gating; use `/auth/me` permissions.
4. `204` has no body.
5. Lists cap `limit` at 100 and only allow documented sorts.
6. Ticket `token` rotates per fetch — render the QR on demand.
7. Proof/media responses may have `url: null`; show metadata, not a broken image.
8. `verifiedAmount: null` means "not visible", not zero.
9. Dates and capacity lock once `registeredCount > 0`
   (`422 event_locked_after_registrations`).
10. Publishing with a managed venue requires an APPROVED allocation.
11. CSV and PDF downloads need the Bearer header — fetch blobs, don't use plain
    `<a href>`.
12. Form field deletion is blocked once answers exist (`409 field_has_answers`).
13. Committee members can update only their own task's `status`/`notes`.
14. Verify/approve cascades are server-side; never construct a confirmed state
    locally.
15. The client must never calculate `registeredCount`, capacity availability, or
    payment status — refetch after mutations.
