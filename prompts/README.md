# prompts/

This directory holds **AI session exports** used during the assessment.
Do not summarise, rewrite, reorder, or delete turns in exported session files.

> Redaction policy: credentials, personal information, and local absolute paths
> may be redacted if needed. Any redaction should be recorded in the index below.

---

## 1. Tool inventory

| Tool     | Model / mode           | Dates used              | Export file(s)                                                                                                                                                                                |
| -------- | ---------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenCode | (see session metadata) | 2026-12-10 – 2026-12-13 | `2026-12-10-planning-and-architecture.json`, `2026-12-11-implementation-and-verification.json`, `2026-12-12-implementation-hardening-and-audit.json`, `2026-12-13-audit-p1-p2-hardening.json` |

---

## 2. Export procedure (OpenCode)

```bash
# List sessions in this project
opencode session list

# Export a session as JSON
opencode export <session-id> > prompts/YYYY-MM-DD-topic.json

# Optional: sanitize sensitive transcript/file data (record if used)
opencode export <session-id> --sanitize > prompts/YYYY-MM-DD-topic.json
```

- Keep JSON structure intact.
- Export after each major working session (do not wait until final submission).
- If a tool cannot export, keep a public share link or a complete verbatim transcript file and record it here.

---

## 3. Naming convention

```text
prompts/
├── README.md
├── 2026-12-10-planning-and-architecture.json
├── 2026-12-11-implementation-and-verification.json
├── 2026-12-12-implementation-hardening-and-audit.json
└── 2026-12-13-audit-p1-p2-hardening.json
```

---

## 4. Session index

| #   | File                                                 | Tool     | Date       | Topic                                                                                                   | Redactions                                                         |
| --- | ---------------------------------------------------- | -------- | ---------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | `2026-12-10-planning-and-architecture.json`          | OpenCode | 2026-12-10 | Audit, research, architecture, docs/planning                                                            | None recorded                                                      |
| 2   | `2026-12-11-implementation-and-verification.json`    | OpenCode | 2026-12-11 | Implementation, fixes, tests, E2E/CI hardening, verification                                            | None recorded                                                      |
| 3   | `2026-12-12-implementation-hardening-and-audit.json` | OpenCode | 2026-12-12 | Admin past-events fix, deployment hardening, audit cleanup, README/test-report/prompt sync              | Exported with `--sanitize`; residual local path strings may remain |
| 4   | `2026-12-13-audit-p1-p2-hardening.json`              | OpenCode | 2026-12-13 | Audit, P1/P2 hardening, booking dialog/live total, live API audit, OpenAPI/docs refresh, E2E dialog fix | Exported with `--sanitize`; residual local path strings may remain |

---

## 5. Redaction rules

- Prefer environment variables/placeholders over real secrets.
- Do not paste real JWT secrets, DB passwords, or tokens.
- If a transcript contains a local absolute path or credential by accident, re-export with `--sanitize` when possible and record the redaction here.
