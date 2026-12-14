# Frontend Dependencies

Policy: the stack is fixed by `AGENTS.md`. A package is added only when an
existing module cannot do the job, it is compatible with Next.js 16 / React 19 /
ES modules, and the functionality is actually implemented in this repository.

**No dependencies were added or upgraded by this work.** The existing set already
covers every implemented feature. `package.json` / `package-lock.json` are
unchanged unless listed under "Changes" below.

## Installed dependencies

| Package | Version | Purpose | Used in | Compatibility notes |
|---|---|---|---|---|
| `next` | 16.5.1 | App Router, build, Cache Components | `app/**`, `next.config.mjs` | Pinned; route groups, `template.jsx`, partial prefetching in use |
| `react` / `react-dom` | 19.3.1 | UI runtime | all components | `useId`, `useReducedMotion`, server/client split |
| `motion` | 15.0.2 | Animation (current Framer Motion package name) | `components/ui/motion.jsx`, `dialog.jsx`, `toast.jsx`, shell, landing | `motion/react` import is the current entry point; do **not** also install `framer-motion` |
| `@tanstack/react-query` | 5.108.7 | Server state | `lib/query-client.jsx`, `hooks/use-authed-query.js`, pages | v5 API (`isPending`, `keepPreviousData`); one client only |
| `axios` | 1.22.0 | HTTP client | `lib/api.js`, all `lib/api/*` modules | Interceptors must stay on the single instance |
| `react-hook-form` | 7.93.0 | Forms | login, event form, profile, password, dialogs | `register`/`handleSubmit`; field errors mapped from `400 errors[]` |
| `@hookform/resolvers` | 7.0.13 | zod resolver bridge | same forms | resolver version must match `zod` |
| `zod` | 4.6.7 | Validation | `lib/schemas/*`, inline schemas | v4 `superRefine`, `z.coerce` |
| `html5-qrcode` | 2.3.9 | Camera QR decoding | `app/(dashboard)/checkin/page.jsx` (dynamic import) | Requires camera permission; `facingMode: environment`; keep it behind a dynamic import |
| `qrcode.react` | 4.2.0 | Render backend-issued ticket QR | `registrations/[id]`, scanner manual entry | QR payload is opaque and server-issued; never generate a token |

## Dev dependencies

| Package | Version | Purpose |
|---|---|---|
| `eslint` | ^10 | Lint gate |
| `eslint-config-next` | 16.5.1 | Next lint preset |
| `vitest` | ^5.1.2 | Unit tests (`tests/*.test.js`, node environment) |

## Deliberately not installed

| Candidate | Reason |
|---|---|
| `framer-motion` | `motion` is the maintained package; installing both duplicates the runtime |
| `@zxing/browser` | `html5-qrcode` is already implemented with tear-down and error taxonomy; switching would replace working output for no functional gain |
| `@tanstack/react-table` | `components/ui/data-table.jsx` already covers sorting-free server-paginated tables; no client-side table features are required |
| `recharts`/`chart.js` | Dashboards render server-aggregated scalars and simple meters; no chart endpoint needs a renderer today |
| `@react-pdf/renderer` | Certificates are backend-issued PDFs (`GET /certificates/{id}/download`); rendering certificates client-side would contradict the contract |
| `date-fns` | `lib/format.js` uses `Intl` for dates, money, and numbers; a second date library would split formatting |
| `sonner` | `components/ui/toast.jsx` is the established toast system |
| `lucide-react` | `components/ui/icons.jsx` is the inline SVG set from the prototype |
| `clsx`/`tailwind-merge` | No Tailwind; class composition is plain strings |
| `next-themes` | Light theme only (`app/app.css` pins `color-scheme: light`) |
| `@testing-library/react`/`jsdom` | Only add together with the first component test. Current tests are pure logic in a node environment |

## When a dependency may be added

1. An endpoint requires a capability no installed module provides.
2. The package is ESM-compatible with React 19 / Next 16 and actively maintained.
3. It does not duplicate an installed package.
4. The feature is implemented in the same change; otherwise it is not added.

Document any addition here with name, purpose, why, usage, and compatibility.

## Changes

None.
