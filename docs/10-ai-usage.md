# 10 — AI Usage, Disclosure, and Prompt History

This document is the working copy of the README's **My AI Usage** section and the
compliance procedure for the assessment's AI policy.

> **The policy in one sentence:** AI use is expected, but it must be disclosed in
> commits, described in the README, and preserved as complete, unedited session
> history in `prompts/`.

---

## 1. Policy requirements

| Requirement                          | Where it is satisfied                          |
| ------------------------------------ | ---------------------------------------------- |
| Disclose which AI tools were used    | README §My AI Usage; §3 below                  |
| Describe how they were used          | README; §4 below                               |
| Reflect on impact                    | README; §7 below                               |
| Co-author every AI-assisted commit   | `Co-authored-by:` trailer; §5 below            |
| Preserve every session verbatim      | `prompts/`; §6 below                           |
| Be ready to discuss in the interview | [`11-interview-prep.md`](11-interview-prep.md) |
| No plagiarism / copied code          | §8                                             |

---

## 2. Tool inventory

| Tool       | Model / mode  | Used for                                                              | Sessions                          |
| ---------- | ------------- | --------------------------------------------------------------------- | --------------------------------- |
| OpenCode   | DeepSeek V4.1 | Planning, architecture, research, scaffolding, tests, debugging, docs | Export all sessions to `prompts/` |
| _Add tool_ | _model_       | _purpose_                                                             | _export/share link_               |

If a tool cannot export history, paste a complete copy of every conversation into a
file in `prompts/` and name the tool. Do not summarise.

---

## 3. How AI was used (by phase)

| Phase         | AI contribution                                              | Human review / verification                                                             |
| ------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Audit         | Parsed the brief, extracted requirements, found ambiguities  | Read the PDFs; confirmed assumptions                                                    |
| Research      | Compared stacks, checked registry versions, surfaced gotchas | Verified official docs; pinned versions                                                 |
| Architecture  | Drafted layers, diagrams, transactions, error model          | Challenged trade-offs; chose the final design                                           |
| Backend       | Test skeletons, boilerplate, error mappers, debugging        | Wrote/ran failing tests first; reviewed every line                                      |
| Frontend      | Component scaffolding, form patterns, accessibility hints    | Adjusted UX; RTL tests; Playwright E2E + axe smoke added                                |
| Testing       | Generated test matrices and edge cases                       | Ensured tests fail for the right reason; removed tautologies                            |
| Documentation | Drafted docs, README, ADRs                                   | Corrected claims that exceeded the implemented state                                    |
| Deployment    | CI YAML, Dockerfiles, runbook, Vercel config                 | GitHub Actions green for pushed commit; Vercel SPA live, Render API up (DB env pending) |

**Principle:** AI accelerates drafting and exploration; the human owns the
requirements, the test-first discipline, the design decisions, and the final code.

---

## 4. Concrete usage examples

- "Decompose this assessment PDF into user stories, business rules, and acceptance
  criteria, and flag ambiguities." → seeded `docs/01-requirements.md`.
- "Given these verified package versions, compare Express, NestJS, and Fastify for
  a 72-hour TDD build." → informed ADR-0001.
- "Write the failing integration test for overbooking, but do not implement the
  fix." → red step before the booking transaction.
- "Review this transaction for race conditions and explain the lock ordering." →
  exposed the raw-SQL row-lock approach that was later replaced with Prisma's
  atomic conditional update.
- "Write a real-PostgreSQL test for Express 5 query coercion and search filters."
  → caught the `req.query` getter mutation bug and later the `%`/`_` wildcard bug.
- "Draft the deployment runbook for Vercel + Render + Neon, including the cookie
  rewrite and Vercel config." → runbook/config written; live deployment still pending.

Do **not** claim AI did work it did not do. The reflection below is deliberately
specific about mistakes and rework.

---

## 5. Commit co-authorship

Every commit where an AI tool contributed must end with two blank lines and a
co-author trailer.

### Recommended command

```bash
git commit \
  -m "feat(bookings): implement transactional ticket booking" \
  -m "Uses an atomic conditional seat decrement, snapshots the price, and inserts the booking transactionally." \
  --trailer "Co-authored-by: OpenCode <opencode@users.noreply.github.com>"
```

Result:

```text
feat(bookings): implement transactional ticket booking

Uses an atomic conditional seat decrement, snapshots the price, and inserts
the booking transactionally.

Co-authored-by: OpenCode <opencode@users.noreply.github.com>
```

### Rules

- Add the trailer at commit time, not in a bulk rewrite at the end.
- Use the actual tool name (e.g. `OpenCode`, `GitHub Copilot`, `ChatGPT`,
  `Claude Code`). A noreply address is fine.
- If a commit is purely human-written, no AI trailer is required. If it is mixed,
  include the trailer.
- Check before pushing:

```bash
git log --format='%h %s%n%b' | grep -B2 -A1 'Co-authored-by' | head -50
```

- Verify the count of AI commits vs total commits and be ready to explain.

### Suggested Git template

Create `.gitmessage`:

```text
<type>(<scope>): <summary>

<why and what>

Co-authored-by: OpenCode <opencode@users.noreply.github.com>
```

Enable it:

```bash
git config commit.template .gitmessage
```

---

## 6. Prompt history procedure (`prompts/`)

The assessment requires **complete, unedited** history for **every** AI session
used on the assessment. Summarised or edited history can cause rejection.

### OpenCode export (verified CLI)

```bash
# List sessions in this project
opencode session list

# Export the current session (the environment exposes its ID)
opencode session export "$OPENCODE_SESSION_ID" > "prompts/$(date +%Y-%m-%d)-planning.json"

# Export a specific older session
opencode session export <session-id> > prompts/2026-12-11-auth-slice.json

# Optional: let the tool redact sensitive transcript/file data
opencode session export <session-id> --sanitize > prompts/2026-12-11-auth-slice.json
```

Notes:

- `opencode session export` writes JSON. JSON is explicitly allowed by the brief.
- `--sanitize` may redact credentials, personal information, and local paths — the
  brief permits these redactions. Do not otherwise edit the file.
- If the export includes a session tree, keep it intact.
- If you use another tool, use its native export (`.md`, `.json`, `.jsonl`, `.txt`)
  or a public share link. If no export exists, paste the complete conversation and
  name the tool.

### Naming convention

```text
prompts/
├── README.md
├── 2026-12-10-planning-and-architecture.json
├── 2026-12-11-implementation-and-verification.json
├── 2026-12-12-implementation-hardening-and-audit.json
└── 2026-12-13-audit-p1-p2-hardening.json
```

### Redaction rules

Allowed:

- Credentials, API keys, tokens.
- Personal information (email addresses, phone numbers).
- Local absolute file paths.

Not allowed:

- Deleting turns.
- Summarising.
- Rewriting prompts or responses.
- Removing failed attempts or mistakes.

### Verification

```bash
ls -lh prompts/
# Every session used appears exactly once; files are non-empty and parse as JSON.
for f in prompts/*.json; do python3 -m json.tool "$f" > /dev/null && echo "OK $f"; done
```

Add a `prompts/README.md` that lists the files, tools, dates, and any redactions —
the index is metadata, not a replacement for the transcripts.

---

## 7. Reflection

I used OpenCode/DeepSeek as a design and drafting partner, not an oracle. It was
fastest at turning the brief into a traceable requirement list, proposing a layered
structure, and generating test skeletons and documentation drafts. It was much
less reliable on framework-specific details: the first booking implementation took
a raw-SQL row-lock route that failed at runtime and contradicted the ORM-only
decision, Express 5's `req.query` getter defeated a naive mutation, and Prisma's
`contains` treated `%` and `_` as SQL wildcards until the repository escaped them.
A documentation pass also produced claims (Playwright green, coverage thresholds
enforced) that were ahead of the actual assets; I corrected those rather than
leaving the blueprint to overstate the build.

Writing the test first made the AI output reviewable. The concurrency test forced
the no-oversell invariant into the design, the real-PostgreSQL event test caught
the query-coercion bug, and the wildcard regression test made the `LIKE` escaping
fix verifiable. I treated a passing happy path as insufficient and asked for the
failure mode explicitly.

I verified the result manually with typecheck, lint, formatting, production builds,
and the full real-PostgreSQL suite, and I checked the OpenAPI document for broken
references and duplicate operation IDs. Live deployment and the Playwright suite
remain open; the README and test report say so.

Next time I would export prompt history at the end of each work session, add E2E
coverage earlier, and keep a short "implemented vs planned" status table so docs
cannot drift ahead of the code. AI-augmented craft, to me, means the syntax is
cheap and the judgment is not: requirements, invariants, review, and evidence are
still the engineer's job.

---

## 8. Responsible-use guardrails

- **No blind copy-paste.** Every AI-generated line is read, understood, and
  validated by tests. If you cannot explain it, do not ship it.
- **No copied repositories.** Do not ask AI to reproduce another project's code.
  Use official docs and write from the requirements.
- **No secrets in prompts.** Redact credentials, tokens, connection strings, and
  personal data before sending.
- **License awareness.** AI output may resemble public code; prefer original
  implementations and cite references in comments/docs.
- **Security review.** AI often produces plausible but insecure auth/CORS/cookie
  code. Verify OWASP guidance and test IDOR/CSRF/XSS paths.
- **Test integrity.** Do not let AI weaken a test to make it pass. Fix the code.
- **Honesty.** Disclose what AI did, including mistakes and rework.

---

## 9. Interview talking points

- How you decomposed the brief and chose the stack.
- How you used AI in the red and green phases differently.
- One AI mistake you caught and how the test caught it.
- How you kept secrets and user data out of prompts.
- How co-author trailers and `prompts/` fit your workflow.
- Why "AI writes code" shifts the job toward requirements, design, and judgment.

---

## 10. Compliance checklist

- [ ] Every AI tool is listed with its role.
- [ ] Every AI-assisted commit has a co-author trailer.
- [ ] `prompts/` contains every session, complete and unedited (redactions only).
- [ ] `prompts/README.md` indexes the files and redactions.
- [ ] README has the final **My AI Usage** section with reflection.
- [ ] No secrets or personal data in prompts or the repo.
- [ ] No copied code; all code is explainable.
- [ ] This planning session is exported before submission.
- [ ] The submission link/bundle includes `prompts/`.
