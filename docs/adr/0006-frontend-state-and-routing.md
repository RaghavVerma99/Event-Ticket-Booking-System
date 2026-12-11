# ADR-0006 — Frontend State and Routing

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The brief requires a modern SPA using React and Tailwind. The app needs
authenticated routes, an event catalogue with filters, booking mutations, and an
admin area. Most state is server state; very little is global client state.

## Decision

- **React 19 + Vite 8** for the SPA.
- **Tailwind CSS 4** via `@tailwindcss/vite` and `@import "tailwindcss"`.
- **React Router 8** in declarative mode (`react-router`, `<BrowserRouter>`).
- **TanStack Query 5** for server state (queries, mutations, invalidation).
- **React Hook Form + Zod** for forms.
- **URL search params** own filters and pagination so views are shareable.
- **Auth context** hydrates from `GET /api/auth/me`; no token in localStorage.
- Local component state for modals, toasts, and transient UI.
- No Redux/Zustand; no global store for server data.
- Component tests use RTL + MSW; E2E uses Playwright.

## Consequences

**Positive**

- Small state surface; the server remains the source of truth.
- Filters survive refresh and can be shared.
- Query invalidation keeps seat counts and bookings fresh after mutations.
- Tailwind 4's Vite plugin removes PostCSS configuration.

**Negative**

- React Router 8 is a recent major; the team must use the `react-router` package
  and current APIs (`react-router-dom` is legacy).
- Query cache keys must be designed carefully to avoid stale views.
- No global store means some prop drilling for UI state (kept shallow).

## Alternatives considered

| Alternative                         | Why not                                                    |
| ----------------------------------- | ---------------------------------------------------------- |
| Next.js                             | SSR is unnecessary; adds server/runtime complexity         |
| Redux Toolkit                       | Server-state caching is the main need; Query is leaner     |
| Zustand                             | Useful, but not needed at this scale                       |
| Angular                             | Brief requires React                                       |
| React Router 7 (`react-router-dom`) | Viable fallback if v8 friction appears                     |
| SWR                                 | Query's mutation/invalidation ergonomics are stronger here |

## References

- `docs/04-architecture.md` §10
- React Router: <https://reactrouter.com/start/declarative/installation>
- TanStack Query: <https://tanstack.com/query/latest>
- Tailwind + Vite: <https://tailwindcss.com/docs/installation/using-vite>
