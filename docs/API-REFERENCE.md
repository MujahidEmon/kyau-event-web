# API Reference — KYAU Event API (as implemented)

Base URL: `http://localhost:4000/api/v1` (configure via
`NEXT_PUBLIC_API_BASE_URL`).

This reference describes the **implemented** surface only. It was compiled from
the backend's route files and drift-guarded OpenAPI document. If a path is not
listed here, it does not exist.

- Machine contract: `GET /api/v1/openapi.json`
- Interactive UI (dev): `GET /api/v1/docs`
- Envelope, status codes, and state machines: `PROJECT-CONTEXT.md` §7–§8

---

## 1. Common conventions

- Auth header: `Authorization: Bearer <accessToken>`.
- JSON bodies unless noted (`multipart/form-data` for uploads).
- Success envelope: `{ "success": true, "message": "...", "data": ..., "meta": ... }`.
- Error envelope: `{ "success": false, "message": "...", "code": "...", "errors": [...] }`.
- `204` → no body.
- List params: `page` (default 1), `limit` (default 20, max 100), `sort`
  (allow-list; prefix `-` for descending).
- Validation errors list **all** failing fields:
  `errors: [{ field, code, message }]`.
- Optional request headers: `Idempotency-Key` (registration create, payment
  submit), `X-Request-Id` (echoed).
- Binary responses: certificate PDF (`application/pdf`), participants CSV
  (`text/csv`, header `X-Export-Truncated`).

---

## 2. Endpoint catalog

Legend: **Auth** = Bearer required; **Public** = no auth. Permission shown is the
route-level key; services additionally enforce object-level scope and may return
404.

### 2.1 Auth

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/auth/login` | Public | Body: exactly one of `email` / `studentId` + `password` (8–128). Rate-limited 5/min. `401` is always `Invalid credentials`. |
| POST | `/auth/refresh` | Public | Body `{ refreshToken }`. Rotates; reuse → `409 refresh_token_reused` and family revocation. |
| POST | `/auth/logout` | Bearer | Body `{ refreshToken? }` → `204`. |
| GET | `/auth/me` | Bearer | Identity, roles, department, effective `permissions[]`. |
| POST | `/auth/password/change` | Bearer | `{ currentPassword, newPassword }` → `204`. Bumps token version. |
| POST | `/auth/register` | Public | Only when `ALLOW_SELF_REGISTRATION=true`; creates `PENDING` student. Otherwise `501`. |
| POST | `/auth/password/forgot` | Public | Always `501 feature_unavailable` (no email provider). |
| POST | `/auth/password/reset` | Public | Complete an admin-issued reset: `{ token, newPassword }`. |

### 2.2 Users & departments

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/users/me` | self | Own profile. |
| GET | `/users/me/assignments` | self | Own event assignments with event summary, role source and effective permissions. |
| GET | `/roles` | `user:assign_role` (global) | Role catalog (`id`, `name`, `scopeType`, `description`) for role assignment. |
| PATCH | `/users/me` | self | Allow-list `{ fullName?, email?, phone? }` — `phone` is the updateable contact no. |
| GET | `/users` | `user:read_dept` | Filters `departmentId`, `role`, `status`, `q`. Dept Admin forced to own department; foreign `departmentId` → 403. |
| POST | `/users` | `user:create` (global) | Every `POST /users` or role grant/revoke by a non-Super-Admin returns `403`. Returns `initialPassword` **once**. Body `{ fullName, email?/studentId?, phone?, departmentId?, roleIds? }`. |
| GET | `/users/{id}` | `user:read_dept` | Out-of-department → 404. |
| PATCH | `/users/{id}` | `user:update` | `{ fullName?, phone? }` only; protected fields → 400. |
| PATCH | `/users/{id}/status` | `user:deactivate` | `{ status: "ACTIVE" \| "INACTIVE" }`; bumps token version. |
| POST | `/users/{id}/password-reset` | `user:update` | Returns `{ token, expiresAt }` (1 hour) for out-of-band delivery. |
| GET | `/users/{id}/roles` | `user:read_dept` | — |
| POST | `/users/{id}/roles` | `user:assign_role` (global) | `{ roleId, departmentId? }` (Super Admin only today). |
| DELETE | `/users/{id}/roles/{roleId}` | `user:assign_role` (global) | `204`. |
| GET | `/departments` | `department:read` | Paginated; filters `status`, `q`. |
| POST | `/departments` | `department:create` (global) | `{ name, code }`; code uppercased. |
| GET | `/departments/{id}` | `department:read` | Out of scope → 404. |
| PATCH | `/departments/{id}` | `department:update` | `{ name?, code? }`. |
| PATCH | `/departments/{id}/status` | `department:deactivate` (global) | `{ status }`. Blocked while active users/events exist (`422 department_in_use`). |
| POST | `/departments/{id}/admin` | — | **Not implemented**; do not call. |

### 2.3 Event categories

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/event-categories` | Public | Filters `isActive`, `q`; paginated. |
| POST | `/event-categories` | `category:create` | Only the six approved categories; others → 400. |
| PATCH | `/event-categories/{id}` | `category:update` | Name / active toggle / display order. |

### 2.4 Events

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/events` | Public | Always `PUBLISHED` + `PUBLIC`. Filters `q`, `categoryId`, `departmentId`, `startAfter`, `startBefore`, `endsAfter`, `availability=has_capacity`. Sort: `startAt`, `createdAt`, `title`, `publishedAt`. |
| GET | `/events/manage/list` | `event:read_dept` | Scoped management list (department ∪ assignments). Must be called instead of `/events` for staff. Filters as above plus `status`, `visibility`. Default sort `-createdAt`. |
| GET | `/events/{id}` | Public/optional | Public if `PUBLISHED` + `PUBLIC`; otherwise scoped. Public response omits `createdById`, `approvedById`, `approvedAt`; always includes `derivedState`. |
| GET | `/events/{id}/status-history` | `event:read_dept` or `event:read_assigned` | Paginated, chronological, includes actor. |
| POST | `/events` | `event:create` | Creates `DRAFT`. Body in §4.1. |
| PATCH | `/events/{id}` | `event:update` | Editable while `DRAFT`/`REJECTED`/`APPROVED`/`PUBLISHED`. `startAt`/`endAt`/`capacity`/`registrationCloseAt` locked once `registeredCount > 0` (`422 event_locked_after_registrations`). Cannot move department. |
| POST | `/events/{id}/submit` | `event:submit` | DRAFT/REJECTED → PENDING_HOD_APPROVAL (faculty), PENDING_SUPER_ADMIN_APPROVAL (HOD/Admin), or APPROVED (Super Admin). |
| POST | `/events/{id}/hod-approve` | `event:hod_approve` | Body `{ note? }`. PENDING_HOD_APPROVAL → PENDING_SUPER_ADMIN_APPROVAL. |
| POST | `/events/{id}/hod-reject` | `event:hod_reject` | Body `{ reason }` (5–500). PENDING_HOD_APPROVAL → REJECTED. |
| POST | `/events/{id}/approve` | `event:approve` | Body `{ note? }`. Super Admin only today. |
| POST | `/events/{id}/reject` | `event:reject` | Body `{ reason }` (5–500). Super Admin only today. |
| POST | `/events/{id}/publish` | `event:publish` | Requires title, description, location, future `endAt`. A managed venue is booked automatically when the event is approved; no separate venue approval is required. |
| POST | `/events/{id}/cancel` | `event:cancel` | Body `{ reason }` (5–500). Revokes tickets, cancels active registrations, notifies participants. |
| POST | `/events/{id}/complete` | `event:complete` | Only when `now >= endAt`. |
| POST | `/events/{id}/archive` | `event:archive` | From COMPLETED/CANCELLED. |
| PATCH | `/events/{id}/registration-window` | `event:update` | `{ registrationCloseAt, registrationOpenAt? }`; only while PUBLISHED; keeps `open < close <= startAt`. |

### 2.5 Sessions, speakers, staff assignments

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/events/{eventId}/sessions` | `event:read_dept` or `event:read_assigned` | Ordered by `orderIndex`. |
| POST | `/events/{eventId}/sessions` | `event:update` | `{ title, description?, startAt, endAt, venue?, orderIndex? }`. |
| PATCH | `/events/{eventId}/sessions/{sessionId}` | `event:update` | Partial; `endAt > startAt`. |
| DELETE | `/events/{eventId}/sessions/{sessionId}` | `event:update` | `204`. |
| GET | `/events/{eventId}/speakers` | `event:read_dept` or `event:read_assigned` | — |
| POST | `/events/{eventId}/speakers` | `event:update` | `{ name, designation?, organization?, bio?, photoMediaId?, sessionId? }`. |
| PATCH | `/events/{eventId}/speakers/{speakerId}` | `event:update` | Partial. |
| DELETE | `/events/{eventId}/speakers/{speakerId}` | `event:update` | `204`. |
| GET | `/events/{eventId}/assignments` | `event:assign_staff` | Staff assignments. |
| POST | `/events/{eventId}/assignments` | `event:assign_staff` | `{ userId, assignmentType }`; types in §2.12. |
| DELETE | `/events/{eventId}/assignments/{assignmentId}` | `event:assign_staff` | `204`. |

### 2.6 Registrations and form fields

| Method | Path | Permission | Notes |
|---|---|---|---|
| POST | `/events/{eventId}/registrations` | Bearer (self) | Body `{ answers: [], documentMediaIds: [] }`. No `userId`. Guards: published, window, audience, capacity, duplicate, form validity. |
| GET | `/events/{eventId}/registrations` | `registration:read_dept` or `registration:read_assigned` | Filters `status`, `paymentStatus`, `q`. |
| GET | `/registrations/me` | Bearer (self) | Own registrations; same filters. |
| GET | `/registrations/{id}` | Bearer (owner/staff) | Others → 404. |
| GET | `/registrations/{id}/status-history` | Bearer (owner/staff) | Paginated. |
| POST | `/registrations/{id}/cancel` | Bearer (self) | `{ reason? }`; before event start. |
| POST | `/registrations/{id}/approve` | `registration:approve` | Also promotes `WAITLISTED` → `APPROVED` (claims a slot). Cascades to CONFIRMED when payment satisfied. |
| POST | `/registrations/{id}/reject` | `registration:reject` | `{ reason }` (3–500); frees capacity. |
| POST | `/registrations/{id}/waitlist` | `registration:waitlist` | PENDING → WAITLISTED (releases slot). |
| GET | `/events/{eventId}/registration-form-fields` | Bearer (any) | Render the registration form. No policy guard beyond authentication. |
| POST | `/events/{eventId}/registration-form-fields` | `event:update` | `{ label, fieldType, isRequired, options?, orderIndex? }`. |
| PATCH | `/events/{eventId}/registration-form-fields/{fieldId}` | `event:update` | Partial. |
| DELETE | `/events/{eventId}/registration-form-fields/{fieldId}` | `event:update` | `409 field_has_answers` once answers exist. |

### 2.7 Payments

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/events/{eventId}/payment-config` | `payment:configure`, `payment:read_assigned`, or `payment:submit_self` (actively registered participant) | 404 outside scope. Participants only see instructions for events they are registered in. |
| PUT | `/events/{eventId}/payment-config` | `payment:configure` | Upsert. Paid requires `feeAmount > 0`; free requires `0`; BDT only. |
| POST | `/events/{eventId}/payment-config/method-accounts` | `payment:configure` | Upsert per method: `{ method, receiverAccount, accountType?, isEnabled?, instructions? }`. |
| DELETE | `/payment-configs/{configId}/method-accounts/{accountId}` | `payment:configure` | `204`. |
| GET | `/events/{eventId}/payment-submissions` | `payment:read_assigned` | Filters `status`, `method`, `q`. |
| POST | `/registrations/{id}/payments` | Bearer (owner) | Submit proof; body §4.4. |
| GET | `/registrations/{id}/payments` | Bearer (owner/staff) | Submission history (append-only). |
| GET | `/payment-submissions/{id}` | Bearer (owner/staff) | Detail. |
| GET | `/payment-submissions/{id}/proof` | Bearer (owner/verifier) | Metadata; `url` may be `null`. Staff access audited. |
| POST | `/payment-submissions/{id}/verify` | `payment:verify` | Body `{ note? }`; assigned verifier only. |
| POST | `/payment-submissions/{id}/reject` | `payment:reject` | Body `{ reason }`. |
| POST | `/payment-submissions/{id}/request-resubmission` | `payment:request_resubmission` | Body `{ reason }`. |
| POST | `/payment-submissions/{id}/notes` | `payment:add_note` | Body `{ note }`; internal only. |
| POST | `/payment-submissions/{id}/under-review` | `payment:verify` | No body. |
| GET | `/payment-submissions/{id}/reviews` | Bearer (owner/staff) | Review history. |
| POST | `/registrations/{id}/refunds` | `payment:record_refund` (global) | Super Admin only today; record-only. |
| GET | `/registrations/{id}/refunds` | Bearer (owner/staff) | — |

### 2.8 Tickets and attendance

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/registrations/{id}/ticket` | Bearer (owner) | `409` unless CONFIRMED. Refreshes the active token on each call. Returns `{ ticketId, eventId, registrationId, status, token, qrPayload, issuedAt }`. |
| POST | `/tickets/{ticketId}/reissue` | `event:update` | Revokes current, issues new, preserves chain. |
| POST | `/events/{eventId}/attendance/check-in` | `attendance:checkin` | `{ token }`; SCANNER/ORGANIZER assigned to this event. |
| POST | `/events/{eventId}/attendance/manual` | `attendance:manual_checkin` | `{ registrationId, reason }` (5–300). |
| GET | `/events/{eventId}/attendance` | `attendance:read_assigned` | Filters `method`, `q` (name search only when the caller may see names); paginated. |
| GET | `/events/{eventId}/attendance/lookup` | `attendance:manual_checkin` | Minimal participant lookup for manual check-in (`q` name/studentId, `limit` ≤ 50). |
| POST | `/attendance/{id}/corrections` | `attendance:correct` | `{ correctionType: "UNDO"\|"REINSTATE"\|"EDIT", reason }`. |
| GET | `/attendance/me` | Bearer (self) | Own attendance history. |

### 2.9 Committees and tasks

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/events/{eventId}/committees` | `committee:read_assigned` | Managers see all; members see their committees. |
| POST | `/events/{eventId}/committees` | `committee:manage` | `{ type, name?, description? }`. |
| GET | `/committees/me` | Bearer (self) | Caller's committees and roles. |
| GET | `/committees/{id}` | `committee:read_assigned` | Member-scoped. |
| PATCH | `/committees/{id}` | `committee:manage` | `{ name?, description? }`. |
| DELETE | `/committees/{id}` | `committee:manage` | `204`; cascades the committee's members and tasks. |
| POST | `/committees/{id}/members` | `committee:manage` | `{ userId, roleInCommittee: "LEAD"\|"MEMBER" }`. |
| DELETE | `/committees/{id}/members/{userId}` | `committee:manage` | `204`. |
| GET | `/committees/{id}/tasks` | `committee:read_assigned` | Filters `status`, `assigneeId`, `q`. |
| POST | `/committees/{id}/tasks` | `committee:manage_tasks` | `{ title, description?, assigneeId?, dueAt?, status? }`; assignee must be a member. |
| PATCH | `/tasks/{id}` | `committee:update_own_task` | Lead/manager may edit any field; a plain member may send only `status`/`notes` on their own task. |
| DELETE | `/tasks/{id}` | `committee:manage_tasks` | `204`. |

### 2.10 Tours (Department Tour events)

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/events/{eventId}/tour` | `event:read_dept`/`event:read_assigned` | Details + itinerary + groups. |
| PUT | `/events/{eventId}/tour` | `event:update` | Upsert one per event; category must be `department-tour` (`422 not_a_tour_event`). |
| POST | `/events/{eventId}/tour/itinerary` | `event:update` | `{ activity, location?, startAt?, orderIndex? }`. |
| DELETE | `/events/{eventId}/tour/itinerary/{itemId}` | `event:update` | `204`. |
| POST | `/events/{eventId}/tour/groups` | `event:update` | `{ name, capacity?, vehicleInfo? }`. |
| DELETE | `/events/{eventId}/tour/groups/{groupId}` | `event:update` | `204`. |

### 2.11 Venues and room allocations

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/venues` | `venue:read` | Any authenticated user. Filters `q`, `departmentId`, `status`, `availableFrom`, `availableTo`. Rows include `booked`, `nextBooking` derived from events approved/published with that venue. |
| GET | `/venues/availability` | `venue:read` | Required `venueId`, `from`, `to`; returns availability + conflicting booking. |
| GET | `/venues/{id}` | `venue:read` | — |
| GET | `/venues/{id}/schedule` | `venue:read` | Upcoming APPROVED bookings. |
| POST | `/venues` | `venue:manage` (global) | Super Admin: `{ name, location?, capacity?, description?, departmentId?, status? }`. |
| PATCH | `/venues/{id}` | `venue:manage` | Partial. |
| DELETE | `/venues/{id}` | `venue:manage` | Soft-deactivate; blocked with upcoming approved bookings (409). |
| GET | `/events/{eventId}/allocations` | `venue:read_allocations` or `venue:request` | Event's requests. |
| POST | `/events/{eventId}/allocations` | `venue:request` | Head of Department only: `{ venueId, startAt?, endAt?, purpose? }`. Overlap → 409. |
| GET | `/venue-allocations` | `venue:approve` or `venue:read_allocations` | Filters `status`, `venueId`, `eventId`, `departmentId`. Super Admin sees all; Dept Admin sees their department. |
| POST | `/venue-allocations/{id}/approve` | `venue:approve` (global) | Body `{ note? }`; conflict → 409. |
| POST | `/venue-allocations/{id}/reject` | `venue:approve` (global) | Body `{ note }` (3–500). |
| POST | `/venue-allocations/{id}/cancel` | `venue:cancel` or `venue:approve` | Body `{ reason? }`. |

### 2.12 Notifications, announcements, feedback, certificates

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/notifications` | Bearer (self) | Filters `read`, `type`; `meta.unread`. |
| PATCH | `/notifications/{id}/read` | Bearer (self) | 200; another user's → 404. |
| POST | `/notifications/read-all` | Bearer (self) | `204`. |
| GET | `/events/{eventId}/announcements` | Bearer (staff/participant) | Service-scoped. |
| POST | `/events/{eventId}/announcements` | `event:update` | `{ title, body }`; notifies confirmed registrants. |
| GET | `/events/{eventId}/feedback-form` | Bearer | Questions for participants/staff. |
| PUT | `/events/{eventId}/feedback-form` | `event:update` | `{ isEnabled, questions: [{ label, questionType, options?, isRequired, orderIndex }] }`; blocked after submissions (409). |
| POST | `/events/{eventId}/feedback` | `feedback:submit_self` | `{ answers: [{ questionId, rating?|value?|valueJson? }] }`; one per confirmed registration. |
| GET | `/events/{eventId}/feedback/summary` | `feedback:read_summary` | Aggregates only. |
| GET | `/events/{eventId}/certificate-config` | `event:update` or `certificate:issue` | — |
| PUT | `/events/{eventId}/certificate-config` | `event:update` | `{ enabled, title, bodyTemplate?, minAttendancePercentage }`. |
| GET | `/events/{eventId}/certificates` | `certificate:issue` | Filter `status`. |
| GET | `/registrations/{id}/certificate` | `certificate:read_self` or `certificate:issue` | Others → 404. |
| POST | `/registrations/{id}/certificate` | `certificate:issue` | Eligibility enforced; one ACTIVE per registration. |
| GET | `/certificates/verify/{code}` | Public | Minimal disclosure. |
| GET | `/certificates/{id}/download` | `certificate:read_self` or `certificate:issue` | PDF; Bearer required. |
| POST | `/certificates/{id}/revoke` | `certificate:revoke` | `{ reason }`. |
| POST | `/certificates/{id}/reissue` | `certificate:issue` | Revokes + replaces, preserves chain. |

### 2.13 Reports, dashboard, media, system

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/dashboard` | Bearer | Role-scoped overview (§5.3). |
| GET | `/dashboard/departments/{departmentId}` | `report:read_dept` or `event:read_dept` | Out of scope → 404. |
| GET | `/dashboard/institution` | `report:read_any` (global) | Super Admin by default. |
| GET | `/reports/departments/{departmentId}/summary` | `report:read_dept` or `event:read_dept` | — |
| GET | `/reports/institution/summary` | `report:read_any` (global) | — |
| GET | `/events/{eventId}/reports/summary` | `report:read_assigned` | Registration counts by status. |
| GET | `/events/{eventId}/reports/registrations` | `report:read_assigned` | Alias of summary. |
| GET | `/events/{eventId}/reports/payments` | `report:read_assigned` | `verifiedAmount` may be `null`. |
| GET | `/events/{eventId}/reports/attendance` | `report:read_assigned` | Attended vs confirmed, QR/manual split. |
| GET | `/events/{eventId}/reports/committees` | `report:read_assigned` | Committee/task counts. |
| GET | `/events/{eventId}/reports/participants` | `report:read_assigned` | Fields: `studentName`, `studentId`, `status`, `paymentStatus`, `registeredAt`. Filter `status`. |
| GET | `/events/{eventId}/reports/participants.csv` | `report:export` | CSV blob; 10 000-row cap; `X-Export-Truncated`. |
| POST | `/media/uploads` | Bearer | Multipart `file` + `purpose`. 5 MB max; JPEG/PNG/WebP/PDF. |
| GET | `/media/{id}` | Bearer (owner) | Metadata only; never a public URL. |
| GET | `/health` | Public | Liveness. |
| GET | `/health/ready` | Public | Readiness; 503 when DB is down. |

---

## 3. Permission → UI capability map

| UI capability | Key(s) |
|---|---|
| Create event | `event:create` |
| Edit event / sessions / speakers / window | `event:update` |
| Submit draft | `event:submit` |
| Approve / reject event | `event:approve` / `event:reject` (Super Admin today) |
| Publish event | `event:publish` |
| Cancel / complete / archive event | `event:cancel` / `event:complete` / `event:archive` |
| Assign staff | `event:assign_staff` |
| List registrations | `registration:read_dept` / `registration:read_assigned` |
| Approve / reject / waitlist registrations | `registration:approve` / `registration:reject` / `registration:waitlist` |
| Export participants CSV | `report:export` (the CSV endpoint's guard; `registration:export` is granted but not used by a route) |
| Configure payment | `payment:configure` |
| Verify payment | `payment:verify` (+ `payment:read_proof` for the file) |
| Reject payment / request resubmission / notes | `payment:reject` / `payment:request_resubmission` / `payment:add_note` |
| Record refund | `payment:record_refund` (Super Admin today) |
| QR check-in / manual check-in | `attendance:checkin` / `attendance:manual_checkin` |
| Correct attendance / view list | `attendance:correct` / `attendance:read_assigned` |
| Manage committees / tasks | `committee:manage` / `committee:manage_tasks` |
| Update own task | `committee:update_own_task` |
| Reports / export | `report:read_assigned`, `report:read_dept`, `report:read_any`, `report:export` |
| Manage users | `user:read_dept`, `user:update`, `user:deactivate`, `user:create`, `user:assign_role` |
| Manage departments | `department:read`, `department:create`, `department:update`, `department:deactivate` |
| Manage categories | `category:create`, `category:update` |
| Venue catalogue management | `venue:manage` (Super Admin) |
| Request a room | `venue:request` (Dept Admin) |
| Approve rooms | `venue:approve` (Super Admin) |
| Venue allocations read / cancel | `venue:read_allocations` / `venue:cancel` |
| Feedback summary | `feedback:read_summary` |
| Issue / revoke certificate | `certificate:issue` / `certificate:revoke` |

---

## 4. Request bodies

All bodies reject unknown keys (`400 validation_error`). Send only the fields a
form owns.

### 4.1 Create event

```json
{
  "title": "AI Research Seminar",
  "description": "…",
  "categoryId": "uuid",
  "departmentId": "uuid",
  "visibility": "PUBLIC",
  "audience": "UNIVERSITY",
  "venue": "Main Auditorium",
  "venueId": "uuid",
  "timezone": "Asia/Dhaka",
  "startAt": "2026-12-10T09:00:00Z",
  "endAt": "2026-12-10T13:00:00Z",
  "registrationOpenAt": "2026-11-25T00:00:00Z",
  "registrationCloseAt": "2026-12-08T23:59:59Z",
  "capacity": 200,
  "requiresApproval": true,
  "allowWaitlist": false,
  "coverMediaId": "uuid",
  "contactEmail": "events@kyau.edu.bd",
  "contactPhone": "+880…"
}
```

Rules: `endAt > startAt`; `registrationCloseAt <= startAt`;
`registrationOpenAt < registrationCloseAt`; `capacity` integer 0–1,000,000.
`venue` (free text) and `venueId` (managed room) are both optional, but publish
requires at least one. `PATCH` accepts any subset, with the same window rules.

### 4.2 Form field

```json
{
  "label": "Department",
  "fieldType": "SELECT",
  "isRequired": true,
  "options": ["CSE", "EEE", "BBA"],
  "orderIndex": 0
}
```

`fieldType`: `TEXT | TEXTAREA | NUMBER | DATE | SELECT | MULTISELECT | CHECKBOX | FILE`.
`SELECT`/`MULTISELECT` require `options`; other types must not send it.

### 4.3 Payment config and method account

```json
{
  "isPaid": true,
  "feeAmount": 500,
  "currency": "BDT",
  "paymentDeadline": "2026-12-05T23:59:59Z",
  "proofRequired": true,
  "instructions": "Send money, then submit the TrxID and a screenshot."
}
```

```json
{
  "method": "BKASH",
  "receiverAccount": "018XXXXXXXX",
  "accountType": "PERSONAL",
  "isEnabled": true,
  "instructions": "Use Send Money, not Payment."
}
```

`method`: `BKASH | NAGAD | ROCKET | OTHER_MFS | BANK`.

### 4.4 Submit payment

```json
{
  "method": "BKASH",
  "amount": 500,
  "senderAccount": "017XXXXXXXX",
  "receiverAccount": "018XXXXXXXX",
  "reference": "8N7A2BXYZ",
  "paidAt": "2026-11-28T10:30:00Z",
  "proofMediaId": "uuid",
  "note": "Paid from my personal bKash"
}
```

`amount` must equal the configured fee. `reference` is normalized
(`trim → uppercase → strip spaces/hyphens`) and globally unique. `proofMediaId`
is required when `proofRequired` is true.

### 4.5 Review and refund

```json
{ "note": "Amount matched the bank statement" }
{ "reason": "Reference not found in the statement" }
{ "amount": 500, "reason": "Event cancelled", "submissionId": "uuid" }
```

### 4.6 Venue and allocation

```json
{ "name": "Main Auditorium", "location": "Administrative Building", "capacity": 600, "departmentId": null, "status": "ACTIVE" }
{ "venueId": "uuid", "startAt": "2026-12-10T08:00:00Z", "endAt": "2026-12-10T14:00:00Z", "purpose": "Seminar setup" }
```

### 4.7 User and role

```json
{ "fullName": "A. Rahman", "email": "a.rahman@kyau.edu.bd", "studentId": "2021001", "phone": "017…", "departmentId": "uuid", "roleIds": ["uuid"] }
{ "fullName": "A. Rahman", "phone": "017…" }
{ "roleId": "uuid", "departmentId": "uuid" }
{ "status": "INACTIVE" }
```

`createUserSchema` requires `email` or `studentId`. The response includes
`initialPassword` once — display it in a copy-once dialog and never log it.

### 4.8 Committee, task, tour, feedback, certificate

```json
{ "type": "REGISTRATION", "name": "Registration Committee", "description": "…" }
{ "title": "Prepare badge desk", "assigneeId": "uuid", "dueAt": "2026-12-09T10:00:00Z", "status": "TODO" }
{ "status": "IN_PROGRESS", "notes": "Badges printed" }
{ "destination": "Cox's Bazar", "consentRequired": true, "supervisorName": "…", "supervisorContact": "…" }
{ "isEnabled": true, "questions": [{ "label": "Rate the event", "questionType": "RATING", "isRequired": true, "orderIndex": 0 }] }
{ "answers": [{ "questionId": "uuid", "rating": 5 }] }
{ "enabled": true, "title": "Certificate of Participation", "minAttendancePercentage": 0 }
{ "reason": "Issued in error" }
```

---

## 5. Response shapes

### 5.1 Login (`POST /auth/login`)

```json
{
  "accessToken": "…",
  "refreshToken": "…",
  "accessExpiresIn": 900,
  "refreshExpiresAt": "2026-12-17T09:00:00.000Z",
  "user": {
    "id": "uuid",
    "fullName": "Example Student",
    "email": "student@example.edu",
    "studentId": null,
    "status": "ACTIVE",
    "department": { "id": "uuid", "name": "Example Dept", "code": "EXD1" },
    "roles": [{ "name": "STUDENT", "scopeType": "SELF", "departmentId": null }]
  }
}
```

### 5.2 `/auth/me`

```json
{
  "id": "uuid",
  "fullName": "…",
  "status": "ACTIVE",
  "department": { "id": "uuid", "name": "…", "code": "…" },
  "roles": [{ "name": "…", "scopeType": "…", "departmentId": null }],
  "permissions": ["user:read_self", "…"]
}
```

### 5.3 Dashboard (`GET /dashboard`)

```json
{
  "scope": "INSTITUTION",
  "events": { "total": 0, "byStatus": { "DRAFT": 0, "PUBLISHED": 0 } },
  "registrations": { "total": 0, "byStatus": { "PENDING": 0, "CONFIRMED": 0 } },
  "payments": { "byStatus": { "SUBMITTED": 0, "VERIFIED": 0 }, "verifiedAmount": "0" },
  "attendance": { "attended": 0, "confirmedRegistrations": 0, "percentage": 0 },
  "upcomingEvents": [
    {
      "id": "uuid", "title": "…", "startAt": "…", "venue": "…",
      "venueRef": { "id": "uuid", "name": "…", "location": "…" },
      "capacity": 100, "registeredCount": 12,
      "category": { "name": "Seminar" },
      "department": { "id": "uuid", "name": "…", "code": "…" }
    }
  ],
  "departments": [{ "id": "uuid", "name": "…", "code": "…" }]
}
```

`scope` is one of `INSTITUTION`, `DEPARTMENTS`, `EVENTS`, `NONE` (verified
against the backend implementation; the plural forms are the live values).
`departments` is `null` for event-scoped users, and the array for institution and
department scopes.

### 5.4 Event (list/manage/detail)

The event object contains the public fields plus, for scoped management
responses, `createdById`, `approvedById`, `approvedAt`. Every response adds:

```json
"derivedState": { "registrationOpen": true, "ongoing": false }
```

`derivedState` is `null` when the event is not PUBLISHED.

### 5.5 Registration

```json
{
  "id": "uuid", "eventId": "uuid", "userId": "uuid",
  "status": "CONFIRMED", "paymentStatus": "WAIVED",
  "registeredAt": "…", "confirmedAt": "…", "cancelledAt": null,
  "answers": [], "documents": []
}
```

### 5.6 Ticket

```json
{
  "ticketId": "uuid", "eventId": "uuid", "registrationId": "uuid",
  "status": "ACTIVE", "token": "opaque-256-bit-token",
  "qrPayload": "opaque-256-bit-token", "issuedAt": "…"
}
```

`qrPayload` is identical to `token`; encode it verbatim. Each fetch rotates it.

### 5.7 Venue

```json
{
  "id": "uuid", "name": "Main Auditorium",
  "location": "Administrative Building", "capacity": 600,
  "departmentId": null, "status": "ACTIVE",
  "booked": true,
  "nextBooking": {
    "allocationId": "uuid", "eventId": "uuid",
    "eventTitle": "Annual Seminar", "eventSlug": "annual-seminar",
    "startAt": "…", "endAt": "…", "ongoing": true
  }
}
```

`booked` is true only while an APPROVED booking is in progress.

---

## 6. Error codes to branch on

| Code | Typical status | Meaning |
|---|---|---|
| `validation_error` | 400 | Zod validation; read `errors[]` |
| `invalid_sort` | 400 | Unknown `sort` field |
| `unauthenticated` | 401 | Missing/expired/revoked access token |
| `forbidden` | 403 | Caller holds no capability |
| `not_found` | 404 | Missing **or** outside scope |
| `invalid_transition` | 409 | Illegal state change |
| `duplicate_registration` | 409 | Active registration exists |
| `duplicate_payment_reference` | 409 | Reference already used |
| `capacity_exceeded` | 409 | Event full |
| `ticket_already_used` / `ticket_revoked` / `wrong_event` | 409 | Ticket state |
| `ticket_invalid` | 404 | Unknown token or another event |
| `registration_closed` | 422 | Outside registration window |
| `registration_not_confirmed` | 409 | Ticket requested for unconfirmed registration |
| `cancellation_window_closed` | 422 | Self-cancel after start |
| `payment_window_closed` | 422 | Deadline/event started |
| `amount_mismatch` | 422 | Amount ≠ configured fee |
| `proof_required` | 422 | Proof missing |
| `payment_method_unavailable` | 422 | Method not enabled |
| `not_paid_event` | 422 | Paid action on a free event |
| `free_event` | 422 | Review action on a free event |
| `checkin_window_closed` | 422 | Outside `startAt − 2h` … `endAt` |
| `event_not_checkinable` | 422 | Event not PUBLISHED/COMPLETED |
| `already_checked_in` | 409 | Manual duplicate |
| `event_locked_after_registrations` | 422 | Dates/capacity locked |
| `event_incomplete` / `event_window_invalid` | 422 | Publish guards |
| `event_not_ended` | 422 | Complete too early |
| `venue_not_approved` | 422 | Publish with unapproved managed venue |
| `venue_unavailable` | 409 | Overlapping allocation |
| `venue_inactive` | 422 | Inactive room |
| `field_has_answers` | 409 | Form field deletion blocked |
| `assignee_not_member` | 409 | Task assignee not in committee |
| `department_in_use` | 422 | Department deactivation blocked |
| `rate_limited` | 429 | Back off |
| `refresh_token_reused` | 409 | Session family revoked; log out |
| `feature_unavailable` | 501 | Do not offer the action |

---

## 7. Notes for client implementation

1. **Single-flight refresh** — one shared promise; retry the original request
   once; on failure clear tokens and go to `/login`.
2. **Query keys** should include every server filter and the page, so cached
   pages never mix scopes.
3. **Mutations** should invalidate both the item and its list (and the dashboard
   when counts change).
4. **Blob downloads** (CSV, PDF) need the `Authorization` header; use the axios
   instance with `responseType: 'blob'`.
5. **Optional auth**: `GET /events` and `GET /events/{id}` work anonymously, but
   scoped fields require the Bearer token. Send it when available.
6. **Polling**: dashboard/report counts and notifications are not pushed.
   Refetch on focus or on a modest interval.
7. **`retry` policy**: don't retry 4xx except 401-refresh; retry
   network/5xx sparingly.
8. **Empty scope**: students get `scope: "NONE"` on `/dashboard`; render empty
   cards rather than an error state.

9. **Role catalogue** — `GET /roles` lists seeded roles with ids and scopes for
   Super Admins holding `user:assign_role`. Clients discover role ids from that
   endpoint; do not hard-code seeded role ids.
