# prompts/

This directory holds **complete AI session exports** used during the assessment.
Do not summarise, rewrite, reorder, or delete turns in exported session files.

> Redaction policy: credentials, personal information, and local absolute paths
> may be redacted if needed. Any redaction should be recorded in the index below.

---

## 1. Tool inventory

| Tool     | Model / mode  | Dates used              | Export file(s)                                                                                                                                       |
| -------- | ------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenCode | DeepSeek V4.1 | 2026-12-10 – 2026-12-12 | `2026-12-10-planning-and-architecture.json`, `2026-12-11-implementation-and-verification.json`, `2026-12-12-implementation-hardening-and-audit.json` |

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
└── 2026-12-12-implementation-hardening-and-audit.json
```

---

## 4. Session index

| #   | File                                                 | Tool     | Date       | Topic                                                                                      | Redactions                                                            |
| --- | ---------------------------------------------------- | -------- | ---------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| 1   | `2026-12-10-planning-and-architecture.json`          | OpenCode | 2026-12-10 | Audit, research, architecture, docs/planning                                               | None recorded                                                         |
| 2   | `2026-12-11-implementation-and-verification.json`    | OpenCode | 2026-12-11 | Implementation, fixes, tests, E2E/CI hardening, verification                               | None recorded                                                         |
| 3   | `2026-12-12-implementation-hardening-and-audit.json` | OpenCode | 2026-12-12 | Admin past-events fix, deployment hardening, audit cleanup, README/test-report/prompt sync | Sanitized export (`--sanitize`): credentials and local paths redacted |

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
python3 -m json.tool prompts/2026-12-12-implementation-hardening-and-audit.json > /dev/null && echo "valid JSON"
```

Checklist:

- [x] Planning session exported.
- [x] Implementation/verification session exported.
- [x] Hardening/audit session exported (sanitized).
- [x] Exported JSON files parse.
- [x] Index matches existing files.
- [x] Latest session contains no unredacted credentials/local paths (sanitized export).
