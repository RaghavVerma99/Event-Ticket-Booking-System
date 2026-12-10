# 10 — AI Usage, Disclosure, and Prompt History

This document is the working copy of the README's **My AI Usage** section and the
compliance procedure for the assessment's AI policy.

> **The policy in one sentence:** AI use is expected, but it must be disclosed in
> commits, described in the README, and preserved as complete, unedited session
> history in `prompts/`.

---

## 1. Policy requirements

| Requirement | Where it is satisfied |
|---|---|
| Disclose which AI tools were used | README §My AI Usage; §3 below |
| Describe how they were used | README; §4 below |
| Reflect on impact | README; §7 below |
| Co-author every AI-assisted commit | `Co-authored-by:` trailer; §5 below |
| Preserve every session verbatim | `prompts/`; §6 below |
| Be ready to discuss in the interview | [`11-interview-prep.md`](11-interview-prep.md) |
| No plagiarism / copied code | §8 |

---

## 2. Tool inventory

| Tool | Model / mode | Used for | Sessions |
|---|---|---|---|
| OpenCode | DeepSeek V4.1 Flash | Planning, architecture, research, scaffolding, tests, debugging, docs | Export all sessions to `prompts/` |
| _Add tool_ | _model_ | _purpose_ | _export/share link_ |

If a tool cannot export history, paste a complete copy of every conversation into a
file in `prompts/` and name the tool. Do not summarise.

---

## 3. How AI was used (by phase)

| Phase | AI contribution | Human review / verification |
|---|---|---|
| Audit | Parsed the brief, extracted requirements, found ambiguities | Read the PDFs; confirmed assumptions |
| Research | Compared stacks, checked registry versions, surfaced gotchas | Verified official docs; pinned versions |
| Architecture | Drafted layers, diagrams, transactions, error model | Challenged trade-offs; chose the final design |
| Backend | Test skeletons, boilerplate, error mappers, debugging | Wrote/ran failing tests first; reviewed every line |
| Frontend | Component scaffolding, form patterns, accessibility hints | Adjusted UX; tested with RTL and Playwright |
| Testing | Generated test matrices and edge cases | Ensured tests fail for the right reason; removed tautologies |
| Documentation | Drafted docs, README, ADRs | Corrected claims; added real evidence |
| Deployment | CI YAML, Dockerfile, runbook | Verified against the platforms; fixed environment issues |

**Principle:** AI accelerates drafting and exploration; the human owns the
requirements, the test-first discipline, the design decisions, and the final code.

---

## 4. Concrete usage examples (replace with real ones)

- "Decompose this assessment PDF into user stories, business rules, and acceptance
  criteria, and flag ambiguities." → used to seed the requirements document.
- "Given these verified package versions, compare Express, NestJS, and Fastify for
  a 72-hour TDD build." → informed ADR-0001.
- "Write the failing integration test for overbooking, but do not implement the
  fix." → red step.
- "Review this transaction for race conditions and explain the lock ordering." →
  caught a missing event lock in cancellation.
- "Generate RTL tests for the booking dialog's disabled states." → reviewed and
  trimmed to meaningful cases.
- "Draft the deployment runbook for Vercel + Render + Neon, including the cookie
  rewrite." → verified in a real browser.

Do **not** claim AI did work it did not do. The reflection should be honest about
where it helped and where it was wrong.

---

## 5. Commit co-authorship

Every commit where an AI tool contributed must end with two blank lines and a
co-author trailer.

### Recommended command

```bash
git commit \
  -m "feat(bookings): implement transactional ticket booking" \
  -m "Locks the event row, checks availability, snapshots the price, and inserts the booking atomically." \
  --trailer "Co-authored-by: OpenCode <opencode@users.noreply.github.com>"
```

Result:

```text
feat(bookings): implement transactional ticket booking

Locks the event row, checks availability, snapshots the price, and inserts
the booking atomically.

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
├── 2026-12-11-backend-auth-events.json
├── 2026-12-12-frontend-spa.json
├── 2026-12-13-debugging-and-deploy.json
└── share-links.md          # only if a tool cannot export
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
python3 -m json.tool prompts/2026-12-10-planning-and-architecture.json > /dev/null && echo OK
```

Add a `prompts/README.md` that lists the files, tools, dates, and any redactions —
the index is metadata, not a replacement for the transcripts.

---

## 7. Reflection template (complete at the end)

Answer honestly in 4–6 short paragraphs:

1. **What did AI accelerate?** Be specific (scaffolding, test matrices, debugging,
   docs).
2. **Where was it wrong?** Give at least one real example (a bad API assumption, a
   race condition, an outdated package, a test that passed for the wrong reason).
3. **How did TDD change your AI usage?** Did tests make AI output safer to accept?
4. **What did you verify manually?** Security, concurrency, deployment, UX.
5. **What would you change next time?** Prompting strategy, session hygiene,
   smaller prompts, more sub-agents, earlier exports.
6. **What does "AI-augmented craft" mean to you now?** Tie it to the job
   description's point that syntax is no longer the hard part; judgment is.

**Draft (replace):**

> I used OpenCode/DeepSeek as a design and drafting partner, not an oracle. It was
> fastest at turning the brief into a traceable requirement list and at generating
> test skeletons. It was unreliable on version-specific setup and initially missed
> the cancellation lock ordering; the concurrency test caught that. Writing the
> test first made the AI output reviewable: I could reject a patch that passed the
> happy path but violated an invariant. The biggest workflow change was treating
> prompts and commits as part of the deliverable, not an afterthought.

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
