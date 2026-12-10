# KYAU Event Web

Admin and organizer dashboard for the KYAU University Event Management System.
Built with Next.js (App Router), React, JavaScript, and Tailwind CSS, against the
existing `kyau-event-backend` REST API.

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

Only `.env.example` is committed. `.env.local` is ignored by git.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Project structure

```
app/            App Router pages and layouts
public/         Static assets
```

The API contract (auth, permissions, endpoints, error codes) is documented in
`kyau-event-backend/docs/DASHBOARD-NEXTJS.md`. The live OpenAPI document is
available at `/api/v1/openapi.json` and `/api/v1/docs` while the backend runs.

## Related repositories

- `kyau-event-backend` — Express 5 + Prisma REST API
- Student mobile app — React Native + Expo (separate repository)
