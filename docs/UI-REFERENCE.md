# UI Reference — KYAU Admin Dashboard prototype

**Prototype:** [`docs/design/kyau-admin-dashboard.html`](./design/kyau-admin-dashboard.html)
Open it directly in a browser. It is a single self-contained file with mock data,
a hash router, and a simulated role switcher. It is a **visual and interaction
reference**, not a source of truth for data shapes.

Use it for: navigation structure, density, table patterns, status badges, form
layout, empty states, the mobile shell, and the general tone. Do not copy its
mock data model or any behavior that conflicts with `API-REFERENCE.md`.

---

## 1. Shell

- **Desktop:** persistent left sidebar (brand crest, grouped nav, user block at
  the bottom) + top bar with page title, search trigger, and page actions.
- **Mobile:** top bar with a menu button and a bottom tab bar
  (`Home`, `Events`, `New`, `Payments`, `More`), plus a slide-in drawer.
- **Content:** page header with title, subtitle, and actions; stat strip; cards;
  flush tables with a search row, segmented filters, and a pagination footer.
- **Role behavior:** the prototype switches among `Super Admin`, `Dept Admin`,
  `Organizer`, and `Volunteer scanner`. Navigation is filtered per role and
  counts appear as badges (pending registrations, payments to verify, pending
  venue requests).

In the real app, replace the simulated role switcher with actual login and filter
the nav by `permissions[]` from `/auth/me` (mapping in
`WEB-BUILD-PLAN.md` §5).

---

## 2. Navigation groups in the prototype

| Group | Items |
|---|---|
| Work | Dashboard, Events, Registrations, Payments, Check-in |
| Programs | Venues, Certificates, Feedback |
| Administration | Departments, People, Categories, Reports, Audit log |
| Footer | Settings |

Two items have **no backend support** and must be omitted or disabled:

- **Audit log** — no HTTP read endpoint exists.
- **Settings** — no settings endpoint exists.

The prototype also shows live badge counts. Real counts must come from
`/dashboard`, or from the relevant list endpoint's `meta.total`; do not compute
them from partial pages.

---

## 3. Screens and what to keep

| Prototype route | Real screen | Keep | Watch out |
|---|---|---|---|
| `login` | `/login` | Split or centered card, KU brand crest, generic error, password visibility toggle | Prototype role buttons are a mock-only shortcut; real login is email **or** studentId + password |
| `dashboard` | `/` | Greeting, stat strip, “next up” card, queue cards, volume chart, department mix | Charts must use `/dashboard` aggregates; there is no per-day series endpoint |
| `events` | `/events` | Segmented status filter, search, table, capacity meter, status badges, row menu | Events have **no `code` field**; show `slug` or a short id. Fee is not on the event — it comes from the payment config |
| `event` | `/events/[id]` | Tabs, summary header, lifecycle actions, status timeline, capacity | Only render legal transitions and permissions |
| `event-new` | `/events/new` | Sectioned form, date-window hints, venue picker, approval/waitlist switches | Map exactly to §4.1; do not invent fields such as event code |
| `venues` | `/venues`, `/venues/requests` | Catalogue cards/table, `booked` state, next booking, request queue | Only Super Admin sees add/edit/approve; Dept Admin sees request/cancel |
| `registrations` | `/events/[id]/registrations` | Status tabs, payment badge, approve/reject actions, bulk affordances | Bulk actions are not in the API; send one request per row |
| `payments` | `/events/[id]/payments`, `/payments` | Search, 50-row queue, row selection, bulk verify, review dialog with verify-and-approve + Send Ticket + next submission | Proof may have no URL; show metadata. `approvePending` on verify confirms a pending registration and issues the ticket |
| `checkin` | `/checkin` | Large scan target, manual token entry, success/error result panel, recent scans | Use `qrPayload`; ticket tokens rotate |
| `certificates` | `/events/[id]/certificates` | Config card, issued list, issue/revoke/reissue, public verification hint | PDF download needs the Bearer header |
| `feedback` | `/events/[id]/feedback` | Form builder, question types, summary charts | No anonymous mode; summary is aggregate-only |
| `departments` | `/departments` | Cards/table with status, create/edit | No department “admin” endpoint; role assignment is via users |
| `users` | `/users` | People table, role tags, status, invite dialog | Invite is Super-Admin-only and returns a one-time password |
| `categories` | `/categories` | Six seeded categories, active toggle | Only the six approved categories can exist |
| `reports` | `/reports` | Summary cards, participant table, export button | Department/institution rollups come from `/reports/*` |
| `audit` | — | Visual only | **Do not build**; no endpoint |
| `settings` | — | Visual only | **Do not build**; no endpoint |

---

## 4. Design tokens

Tokens already implemented in `app/globals.css`:

| Token | Light | Dark |
|---|---|---|
| `--background` | `#f6f8f6` | `#0a120d` |
| `--foreground` | `#0d1a12` | `#e9f0eb` |
| `--surface` | `#ffffff` | `#111c16` |
| `--line` | `rgba(13,26,18,.10)` | `rgba(233,240,235,.12)` |
| `--brand` | `#0f8943` | `#4bd88c` |
| `--brand-strong` | `#0b6c34` | `#3cc97c` |
| `--brand-ink` | `#083f20` | `#0b3a20` |
| `--brand-wash` | `rgba(15,137,67,.09)` | `rgba(75,216,140,.14)` |
| `--accent` | `#db6016` | `#ffa374` |
| `--accent-strong` | `#b94c0d` | `#ffb794` |

The prototype additionally defines status tones (ok/warn/bad/info/quiet/violet)
and chart colors. Reuse the same semantic palette for badges:

- `DRAFT` / neutral → quiet
- `SUBMITTED` / `PENDING` / `UNDER_REVIEW` → warn
- `APPROVED` / `PUBLISHED` / `CONFIRMED` / `VERIFIED` → ok or brand
- `REJECTED` / `CANCELLED` / `REVOKED` → bad
- `COMPLETED` / `ARCHIVED` → info or muted

Do not hard-code hex values in components; add tokens or Tailwind utilities.

---

## 5. Components worth mirroring

- **Buttons:** primary (brand), secondary (outline), ghost/quiet, small, icon.
- **Segmented control** for status filters with counts.
- **Status badge** with a dot and label, plus a distinct payment badge.
- **Stat card** with label, value, and delta/sub-label.
- **Capacity meter** (`registeredCount / capacity`).
- **Table:** sticky header, row hover, right-aligned numeric columns, row menu,
  responsive `data-label` fallback, empty state inside the card.
- **Pagination:** “showing X of Y” + page buttons.
- **Field:** label, input with optional leading icon, help/error text.
- **Switch row** for booleans (paid event, requires approval, allow waitlist).
- **Dialog/drawer** for create/edit and destructive confirmations.
- **Toasts** for success and server `409`/`422` messages.
- **Empty state:** icon, title, explanation, primary action.
- **Timeline** for event and registration status history.
- **Meter/bar chart** and simple SVG area chart for reports.

The prototype's icon set is inline SVG. Extract only the icons you use into a
small `components/ui/icons.jsx`; do not ship the entire prototype.

---

## 6. Known prototype / API mismatches

These are important because the prototype is convincing but models extra data:

1. **Event `code`** does not exist. Use `slug` or a shortened id.
2. **Event fee** is not part of the event. Fetch
   `GET /events/{id}/payment-config`; the manage list has no fee column.
3. **Per-day registration series** is not exposed. Use `/dashboard` totals or
   `/events/{id}/reports/registrations`; do not fabricate a time series.
4. **Global duplicate-reference detection** is not exposed. Submissions are
   listed per event (`/events/{id}/payment-submissions`); there is no cross-event
   duplicate feed.
5. **Bulk approve/reject** has no endpoint. One request per record.
6. **Audit log and settings** have no endpoints.
7. **Role buttons on the login screen** are a demo aid, not a feature. Real
   authorization is server-side and based on permissions.
8. **Ticket/QR** in the prototype is static; real tokens rotate on every fetch.
9. **Scoped data** in the prototype is simulated by `S.role`. The real app must
   trust the server's scoping and handle `403`/`404` as “not available”.
10. **Proof preview** in the prototype always shows an image; real proof access
    may return metadata with `url: null`.

---

## 7. Art direction summary

- Calm, institutional, high-contrast green with a warm orange accent; white
  surfaces on a soft green-tinted background in light mode, deep green-black in
  dark mode.
- Dense but breathable tables; 12–16 px body text; 6–10 px radii; subtle 1 px
  lines rather than heavy shadows.
- Status is communicated by text **and** color (never color alone).
- Numbers right-aligned and tabular where practical; money formatted as BDT.
- Page headers always state scope (“CSE department”, “Institution”) so a user
  knows what they are looking at.
