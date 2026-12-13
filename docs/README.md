# Documentation

Start with [`../BLUEPRINT.md`](../BLUEPRINT.md) for the one-page plan, then use the
table below.

| #   | Document                                      | Read it when                                                                        |
| --- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| 00  | [Project audit](00-audit.md)                  | You want the historical pre-implementation audit, brief deconstruction, assumptions |
| 01  | [Requirements](01-requirements.md)            | You need user stories, acceptance criteria, business rules, edge cases              |
| 02  | [Delivery plan](02-plan.md)                   | You need the 72-hour schedule, milestones, commit narrative, cut lines              |
| 03  | [Research](03-research.md)                    | You want version verification, stack comparisons, gotchas, references               |
| 04  | [Architecture](04-architecture.md)            | You need components, request flows, security, frontend structure                    |
| 05  | [Data model](05-data-model.md)                | You need the ERD, Prisma schema, constraints, indexes, seed strategy                |
| 06  | [API specification](06-api-spec.md)           | You need endpoint contracts, validation, status/error codes                         |
| 07  | [Testing strategy](07-testing-strategy.md)    | You need the TDD workflow, test matrix, concurrency test, gates                     |
| 08  | [DevOps and delivery](08-devops-delivery.md)  | You need CI/CD, Docker, deployment, rollback, troubleshooting                       |
| 09  | [Risk register](09-risk-register.md)          | You need risks, mitigations, open questions, decision log                           |
| 10  | [AI usage](10-ai-usage.md)                    | You need disclosure, co-author trailers, prompt-history compliance                  |
| 11  | [Interview preparation](11-interview-prep.md) | You need the demo script, narrative, likely Q&A                                     |
| —   | [OpenAPI contract](openapi.yaml)              | You need a machine-readable API spec                                                |
| —   | [Test report](test-report.md)                 | You need the results template to populate                                           |
| —   | [ADRs](adr/)                                  | You need the rationale for a specific decision                                      |
| —   | [Screenshots](assets/)                        | You need the capture checklist and final images                                     |

## Conventions used in these documents

- **Must / Should / Could / Won't** follow MoSCoW.
- **BR-xx** are business rules; **US-xx** are user stories; **A-xx** are assumptions;
  **R-xx** are risks; **NFR-xx** are non-functional requirements.
- Dates are ISO-8601; the assessment deadline is assumed to be 2026-12-13 22:00 IST.
- "Target state" means the implementation has not been built yet at the time of
  writing; the documents are the blueprint.
