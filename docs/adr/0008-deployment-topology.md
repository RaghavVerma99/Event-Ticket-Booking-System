# ADR-0008 — Deployment Topology

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The brief asks for a working full-stack app and values a live deployment. The
auth cookie must work in production, and the deployment must be repeatable within
a tight timeline. Free tiers are preferred.

## Decision

Use a **split deployment with a same-origin rewrite**:

- **Vercel** hosts the static React SPA.
- **Render** hosts the Express API as a web service.
- **Neon** hosts PostgreSQL 18.
- `vercel.json` rewrites `/api/*` to the Render API, so the browser sees one
  origin and the JWT cookie is first-party.
- Render runs `prisma migrate deploy` before starting the new instance, using
  `DIRECT_DATABASE_URL`; runtime uses the pooled `DATABASE_URL`.
- GitHub Actions runs CI; deployment is triggered on `main` after green.
- `/api/health` is the platform health check.

**Fallback:** a single Docker container where Express serves the built SPA and the
API from one origin. This removes the rewrite and cookie risk entirely.

## Consequences

**Positive**

- Modern, portfolio-ready split architecture with independent builds.
- No cross-site cookie problems for the browser.
- Free tiers and Git integrations make setup fast.
- The fallback is simple and proven.

**Negative**

- Two services and one database to configure.
- Rewrite must be verified in a real browser (`Set-Cookie` pass-through).
- Free-tier cold starts and connection limits.
- More secrets/environment variables to manage.

## Alternatives considered

| Alternative             | Why not                                           |
| ----------------------- | ------------------------------------------------- |
| Single Docker container | Simpler, but less demonstrative; kept as fallback |
| Railway/Heroku          | Viable; Vercel/Render have stronger free-tier fit |
| Fly.io                  | More control, more ops time                       |
| AWS ECS/RDS/S3          | Too much setup for 72 hours                       |
| GitHub Pages (SPA only) | Cannot host the API                               |

## References

- `docs/08-devops-delivery.md`
- Vercel rewrites: <https://vercel.com/docs/rewrites>
- Render deploys: <https://render.com/docs/deploys>
- Neon connection pooling: <https://neon.com/docs/connect/connection-pooling>
