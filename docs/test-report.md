# Test Report

> **Template.** Replace every `<...>` with real output after a full run. Do not
> submit invented numbers. Link the CI run and attach the coverage artifacts.

---

## 1. Run metadata

| Field | Value |
|---|---|
| Date | `<YYYY-MM-DD HH:MM TZ>` |
| Commit | `<sha>` |
| Branch | `main` |
| Environment | `<local Docker / GitHub Actions>` |
| Node.js | `24.24.0` |
| PostgreSQL | `18.7` |
| npm | `11.x` |
| OS | `<Ubuntu 24.04 / ...>` |
| CI run | `<URL>` |

---

## 2. Summary

| Suite | Total | Passed | Failed | Skipped | Duration |
|---|---:|---:|---:|---:|---:|
| Backend unit | `<n>` | `<n>` | `<n>` | `<n>` | `<s>` |
| Backend integration | `<n>` | `<n>` | `<n>` | `<n>` | `<s>` |
| Frontend (RTL + MSW) | `<n>` | `<n>` | `<n>` | `<n>` | `<s>` |
| E2E (Playwright) | `<n>` | `<n>` | `<n>` | `<n>` | `<s>` |
| **Total** | `<n>` | `<n>` | `<n>` | `<n>` | `<s>` |

**Result:** `<PASS / FAIL>` — `<one-line note>`

---

## 3. Coverage

| Scope | Lines | Branches | Functions | Threshold | Status |
|---|---:|---:|---:|---:|---|
| Backend overall | `<%>` | `<%>` | `<%>` | 80 / 75 / 80 | `<pass/fail>` |
| Backend domain | `<%>` | `<%>` | `<%>` | 90 | `<pass/fail>` |
| Frontend overall | `<%>` | `<%>` | `<%>` | 70 | `<pass/fail>` |

Coverage artifacts: `<link or path>`.

> Reminder: coverage is a floor. List any rule that is covered but lacks a
> failure-mode test.

---

## 4. Commands used

```bash
# Backend
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run test:unit
npm run test:integration
npm run test:coverage

# Frontend
cd frontend
npm ci
npm run test:coverage

# E2E
npm run test:e2e
```

Attach or link the raw output:

- `backend/coverage/lcov-report/index.html`
- `frontend/coverage/lcov-report/index.html`
- `frontend/playwright-report/index.html`

---

## 5. Business-rule verification

| Rule | Test(s) | Status |
|---|---|---|
| BR-01 unique event code | `<file::test>` | `<pass>` |
| BR-02 tickets integer ≥ 1 | `<file::test>` | `<pass>` |
| BR-03 tickets ≤ available | `<file::test>` | `<pass>` |
| BR-04 no past booking | `<file::test>` | `<pass>` |
| BR-05 booking record | `<file::test>` | `<pass>` |
| BR-06 price snapshot | `<file::test>` | `<pass>` |
| BR-07 owner-only cancel | `<file::test>` | `<pass>` |
| BR-08 pre-start cancel | `<file::test>` | `<pass>` |
| BR-09 seat return | `<file::test>` | `<pass>` |
| BR-10 no double cancel | `<file::test>` | `<pass>` |
| BR-11 add seats | `<file::test>` | `<pass>` |
| BR-12 role safety | `<file::test>` | `<pass>` |
| BR-13 admin-only mutations | `<file::test>` | `<pass>` |
| BR-14 auth required | `<file::test>` | `<pass>` |
| BR-15 deleted events hidden | `<file::test>` | `<pass>` |
| BR-16 update self-code | `<file::test>` | `<pass>` |
| BR-17 price non-negative | `<file::test>` | `<pass>` |
| BR-18 seats non-negative | `<file::test>` | `<pass>` |
| BR-19 required fields | `<file::test>` | `<pass>` |
| BR-20 atomic booking | `<concurrency test>` | `<pass>` |
| BR-21 no public admin | `<file::test>` | `<pass>` |
| BR-22 immutable snapshot | `<file::test>` | `<pass>` |

---

## 6. E2E results

| Journey | Browser | Status | Notes |
|---|---|---|---|
| E2E-01 register → search → book → cancel | Chromium | `<pass>` | `<...>` |
| E2E-02 sold-out disabled | Chromium | `<pass>` | `<...>` |
| E2E-03 admin create/edit/add seats/delete | Chromium | `<pass>` | `<...>` |
| E2E-04 attendee blocked from admin | Chromium | `<pass>` | `<...>` |
| E2E-05 validation/server errors | Chromium | `<pass>` | `<...>` |
| E2E-06 mobile smoke | Chromium (375 px) | `<pass>` | `<...>` |

Optional cross-browser run: `<Firefox/WebKit results>`.

---

## 7. Quality gates

| Gate | Status |
|---|---|
| Format check | `<pass>` |
| ESLint | `<pass>` |
| TypeScript (`tsc --noEmit`) | `<pass>` |
| Backend build | `<pass>` |
| Frontend build | `<pass>` |
| Docker build (if used) | `<pass>` |
| Security checks (authZ/IDOR/CSRF/XSS) | `<pass>` |
| Accessibility smoke (axe) | `<pass>` |

---

## 8. Known gaps and risks

| Gap | Why | Impact | Follow-up |
|---|---|---|---|
| `<e.g., no cross-browser E2E>` | `<time>` | `<low>` | `<run locally>` |
| `<e.g., no load test>` | `<out of scope>` | `<low>` | `<k6 later>` |
| `<e.g., rate limiter disabled in tests>` | `<isolation>` | `<none>` | `<unit-tested config>` |

---

## 9. Conclusion

`<2–4 sentences: what passed, what is proven (especially concurrency and
business rules), what remains, and the CI link.>`

**Signed off by:** `<name>` · **Date:** `<date>`
