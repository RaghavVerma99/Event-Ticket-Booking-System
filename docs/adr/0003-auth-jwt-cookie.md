# ADR-0003 — Authentication and JWT Transport

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The brief requires registration, login, and token-based authentication for
protected endpoints. The SPA and API may be deployed on different hosts. The
solution must resist XSS and CSRF, work in modern browsers, and remain easy to
test.

## Decision

- Issue a **JWT (HS256)** with `sub`, `role`, `email`, `iat`, `exp`, `iss`.
- Access-token lifetime: **60 minutes**.
- Deliver the token as an **httpOnly cookie**:
  `HttpOnly; Path=/; SameSite=Lax; Secure` (Secure in production).
- Also return the token in the response body and accept
  `Authorization: Bearer <token>` for API clients and tests.
- Logout clears the cookie. Auth middleware loads the user from the DB by `sub`.
- Role checks happen server-side with `requireRole("ADMIN")`.
- Public registration always creates `USER`; the admin is seeded out of band.
- Production uses a **same-origin `/api` rewrite** so the cookie is first-party.
- Cookie-authenticated state-changing requests validate `Origin` against an
  allow-list (CSRF defence-in-depth).
- No refresh-token rotation or server-side revocation in the MVP.

## Consequences

**Positive**

- JavaScript cannot read the token, reducing XSS impact.
- Same-origin deployment avoids third-party-cookie blocking.
- Bearer support keeps integration tests and API clients simple.
- Role changes/deletions take effect because the user is loaded per request.

**Negative**

- CSRF is possible in principle; mitigated with SameSite, Origin checks, and
  same-origin deployment.
- Stateless JWTs cannot be revoked before expiry.
- A 60-minute session may require re-login during a long demo.
- Cross-site deployments would need `SameSite=None; Secure` and careful CORS.

## Upgrade path

- Add a `tokenVersion` column and check it in auth middleware for revocation.
- Add rotating refresh tokens in httpOnly cookies for longer sessions.
- Add a CSRF double-submit token if the app ever supports cross-site embedding.

## Alternatives considered

| Alternative             | Why not                                                  |
| ----------------------- | -------------------------------------------------------- |
| JWT in `localStorage`   | Readable by XSS; contradicts a security-conscious design |
| JWT in memory only      | Loses session on refresh; needs a refresh flow anyway    |
| Server sessions + Redis | Brief asks for token-based auth; adds infrastructure     |
| OAuth/social login      | Out of scope                                             |
| Long-lived JWT          | Larger blast radius if stolen                            |

## References

- `docs/04-architecture.md` §6
- OWASP JWT Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html>
- OWASP CSRF Prevention: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>
- OWASP Password Storage: <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
