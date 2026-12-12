# prompts/

This directory holds **complete AI session exports** used during the assessment.
Do not summarise, rewrite, reorder, or delete turns in exported session files.

> Redaction policy: credentials, personal information, and local absolute paths
> may be redacted if needed. Any redaction should be recorded in the index below.

---

## 1. Tool inventory

| Tool     | Model / mode                               | Dates used              | Export file(s)                                                                                 |
| -------- | ------------------------------------------ | ----------------------- | ---------------------------------------------------------------------------------------------- |
| OpenCode | DeepSeek V4.1 Flash (per session metadata) | 2026-12-10 – 2026-12-11 | `2026-12-10-planning-and-architecture.json`, `2026-12-11-implementation-and-verification.json` |
| OpenCode | (current session)                          | 2026-12-12              | _export before submission_                                                                     |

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
└── YYYY-MM-DD-<topic>.json
```

---

## 4. Session index

| #   | File                                              | Tool     | Date       | Topic                                                                                  | Redactions             |
| --- | ------------------------------------------------- | -------- | ---------- | -------------------------------------------------------------------------------------- | ---------------------- |
| 1   | `2026-12-10-planning-and-architecture.json`       | OpenCode | 2026-12-10 | Audit, research, architecture, docs/planning                                           | None recorded          |
| 2   | `2026-12-11-implementation-and-verification.json` | OpenCode | 2026-12-11 | Implementation, fixes, tests, E2E/CI hardening, verification                           | None recorded          |
| 3   | _pending export_                                  | OpenCode | 2026-12-12 | Docs/test-report/prompt-index hardening + admin past-events fix + deployment hardening | _record when exported_ |

---

## 5. Redaction rules

**Allowed**

- API keys, tokens, passwords, connection strings.
- Email addresses, phone numbers, other personal data.
- Local absolute paths (e.g. `/home/<user>/...`).

**Not allowed**

- Removing conversation turns.
- Summarising or rewriting responses.
- Hiding failed attempts/mistakes.

If sanitization is used, record it in the index.

---

## 6. Verification

```bash
ls -lh prompts/
python3 -m json.tool prompts/2026-12-10-planning-and-architecture.json > /dev/null && echo "valid JSON"
python3 -m json.tool prompts/2026-12-11-implementation-and-verification.json > /dev/null && echo "valid JSON"
```

Checklist:

- [x] Planning session exported.
- [x] Implementation/verification session exported.
- [ ] Export the latest (current) session before submission.
- [x] Exported JSON files parse.
- [x] Index matches existing files.
- [ ] Confirm no secrets/personal data remain (or record redactions).
