# prompts/

This directory holds the **complete, unedited AI session history** used to build
the assessment. It is a mandatory deliverable.

> Do not summarise, rewrite, reorder, or delete turns. Redact only credentials,
> personal information, and local absolute paths. Summarised or edited history can
> cause immediate rejection.

---

## 1. Tool inventory

| Tool       | Model / mode        | Dates used           | Export file(s)                                                             |
| ---------- | ------------------- | -------------------- | -------------------------------------------------------------------------- |
| OpenCode   | DeepSeek V4.1 Flash | 2026-12-10 → present | `2026-12-10-planning-and-architecture.json`; later sessions pending export |
| _Add tool_ | _model_             | _dates_              | _file or share link_                                                       |

---

## 2. Export procedure (OpenCode)

The OpenCode CLI can export a session as JSON:

```bash
# List sessions in this project
opencode session list

# Export the current session
opencode session export "$OPENCODE_SESSION_ID" > "prompts/$(date +%Y-%m-%d)-<topic>.json"

# Export a specific session
opencode session export <session-id> > prompts/2026-12-11-auth-slice.json

# Optional: let the tool redact sensitive transcript/file data
opencode session export <session-id> --sanitize > prompts/2026-12-11-auth-slice.json
```

- Keep the JSON structure intact.
- If the export includes child sessions, keep them.
- If a tool cannot export, use its public share link and record it below, or paste
  the complete conversation into a `.md`/`.txt` file and name the tool.
- Export at the end of every working day; do not wait until submission.

---

## 3. Naming convention

```text
prompts/
├── README.md
├── 2026-12-10-planning-and-architecture.json
├── 2026-12-11-backend-auth-events.json
├── 2026-12-12-frontend-spa.json
├── 2026-12-13-e2e-deploy-and-docs.json
└── share-links.md
```

Use a date and a short topic. One file per top-level session.

---

## 4. Session index

| #   | File                                        | Tool     | Date         | Topic                                          | Redactions    |
| --- | ------------------------------------------- | -------- | ------------ | ---------------------------------------------- | ------------- |
| 1   | `2026-12-10-planning-and-architecture.json` | OpenCode | 2026-12-10   | Audit, research, architecture, docs            | None recorded |
| 2   | _pending_                                   | OpenCode | 2026-12-11 → | Auth, events, bookings, frontend, verification | _to record_   |

---

## 5. Redaction rules

**Allowed**

- API keys, tokens, passwords, connection strings.
- Email addresses, phone numbers, other personal data.
- Local absolute paths (e.g. `/home/<user>/...`).

**Not allowed**

- Removing a conversation turn.
- Summarising a response.
- Fixing typos or rewriting.
- Hiding failed attempts or mistakes.

If `--sanitize` is used, record that it was used in the index above.

---

## 6. Verification

```bash
ls -lh prompts/
python3 -m json.tool prompts/2026-12-10-planning-and-architecture.json > /dev/null && echo "valid JSON"
```

Checklist:

- [x] The planning session is exported.
- [ ] Every later AI session used on the assessment is exported before submission.
- [x] Exported files are non-empty and parse.
- [ ] The index matches the final file set.
- [ ] No secrets or personal data remain.
- [x] No summaries or edits in exported transcripts.
