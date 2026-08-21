# AI Intelligence Center Phase 2 Development Rules

Status: Historical / Phase 2 Frozen

Scope: AI Intelligence Center Phase 2

Transition Notice: Phase 2 enterprise-oriented expansion ended on 2026-08-21. This document remains authoritative historical evidence for frozen Phase 2 work only. Future Intelligence planning is governed by `docs/PERSONAL_INTELLIGENCE_ENGINE_DEVELOPMENT_RULES.md`. It does not authorize Task 2.3-C or any later enterprise-oriented contract extension.

Frozen Tag: `ai-intelligence-foundation-v2.1.1`

Frozen Commit: `83a2b9213fb91db6f501b6ab5bf0daf7a060036d`

This document defines the stage-specific governance boundary for all AI Intelligence Center Phase 2 development after the Milestone 2.1.1 Final Freeze.

Authoritative sources:

1. `AI_INTELLIGENCE_CENTER_V1_ARCHITECTURE.md`
2. Milestone 2.1.1 Final Freeze at Tag `ai-intelligence-foundation-v2.1.1`
3. `docs/DEVELOPMENT_CHANGE_TRACKING_RULES.md`

---

# 1. Phase 2 Purpose

Phase 2 incrementally builds GitHub AI Intelligence data collection, analysis preparation, and insight capabilities on top of the Milestone 2.1.1 Frozen Foundation.

The Phase must evolve through explicit Milestones, Tasks, Sub Tasks, and independently reversible Commits. New capabilities must reuse the frozen database and security foundation unless a separate written authorization explicitly changes that boundary.

The immediate development direction is:

```text
Milestone 2.1.1 Frozen Foundation
↓
GitHub API Integration
↓
Repository Ingestion and Synchronization
↓
Daily Metrics Collection
↓
Future Deterministic Analysis and Insight Preparation
```

Phase 2 must remain GitHub-focused, owner-isolated, server-controlled, auditable, and safely reversible.

---

# 2. Frozen Boundary

The following Milestone 2.1.1 boundaries are frozen:

- **Database Schema:** Existing GitHub AI repository, metrics, category, ranking, and ingestion-run schema, constraints, indexes, policies, triggers, and functions.
- **Database Types:** Existing TypeScript database contracts synchronized to the frozen schema.
- **RPC Contracts:** Existing atomic category and ranking publication RPC signatures and transactional behavior.
- **Persistence Boundary:** Existing repository, metrics, category, ranking, and ingestion-run persistence interfaces and their server-only ownership boundary.
- **Owner Isolation:** `owner_id` scoping, Owner identity resolution, foreign-key ownership constraints, and RLS isolation.
- **Security Boundary:** Server-only Service Role access, server-only credentials, credential sanitization, protected routes, and separated browser/Cron trust boundaries.
- **Legacy Compatibility Boundary:** The existing `ai_discovery_snapshots` history remains intact, legacy reading remains available, and the new Intelligence model does not silently replace or destroy legacy data.

These boundaries must not be modified without explicit written authorization that names the affected boundary and approves its database, API, security, compatibility, testing, and rollback impact.

Unless separately authorized, Phase 2 Tasks must not:

- Add, remove, or alter a Migration.
- Manually change Preview or Production database state.
- Regenerate or hand-edit database types to introduce schema drift.
- Change RPC parameters, return types, ownership, or atomicity.
- Move Service Role access outside the existing server-only persistence boundary.
- Weaken Owner scoping, RLS, credential protection, or Cron authentication.
- Delete, rewrite, migrate, or disable the legacy snapshot model.
- Change the Frozen Tag or rewrite the Frozen Commit.

If a Task discovers a genuine frozen-boundary gap, implementation must pause and produce a separate impact analysis and authorization request.

---

# 3. Current Phase Scope

The following work is allowed when authorized by the active Task:

- **GitHub API Integration:** Server-side GitHub REST API contracts, authenticated clients, bounded requests, response handling, and rate-limit handling.
- **Data Ingestion:** Fixed and auditable GitHub collection workflows, normalization, deduplication, failure handling, and ingestion observability.
- **Repository Sync:** Idempotent synchronization of normalized GitHub repository identity and metadata through the frozen persistence boundary.
- **Metrics Collection:** Idempotent daily Stars, Forks, Issues, and observation-time collection through the frozen metrics boundary.
- **Future Ranking Preparation:** Collection and normalization of deterministic source data required by a separately authorized future ranking Task.

The following work is prohibited in the current phase unless a later explicit authorization changes the scope:

- Ranking Algorithm implementation or modification.
- Radar UI or other AI Intelligence user-interface development.
- Hugging Face or HuggingFace integration.
- RSS or Atom ingestion.
- News sources, news scraping, or community/social sources.
- Local Skill discovery, installation, update, removal, or management.
- Expansion or refactoring of Hospital, Finance, Art, Blender, Video, Settings, or any other Center.
- LLM classification, semantic ranking, personalized recommendation, or vector search.
- Arbitrary browser-supplied GitHub queries or browser-triggered database writes.

Future ranking preparation may define data contracts and preserve source signals. It must not calculate, publish, or display ranking results.

---

# 4. Development Rules

Before planning or implementing any Phase 2 Task, the developer or AI Agent must read, in this order:

1. `AI_INTELLIGENCE_CENTER_V1_ARCHITECTURE.md`
2. `docs/AI_INTELLIGENCE_PHASE_2_DEVELOPMENT_RULES.md`
3. `docs/DEVELOPMENT_CHANGE_TRACKING_RULES.md`
4. The current Milestone report or Final Freeze report for the active baseline

The active branch, Frozen Tag, Frozen Commit, working-tree status, relevant existing modules, and applicable Task boundary must then be confirmed.

Before code, database, configuration, or API changes begin, an Implementation Plan must be produced. It must include:

- Current architecture and baseline confirmation.
- Milestone, Task, and Sub Task hierarchy.
- Objective and acceptance criteria.
- Added, changed, and removed file expectations.
- Data flow and affected layers.
- Database, API, architecture, security, and legacy compatibility impact.
- Test plan and rollback method.
- Explicit scope exclusions.

Implementation must wait for confirmation of that plan. Only the confirmed Task and Sub Tasks may be implemented. Unplanned scope expansion requires a revised plan and renewed confirmation.

All implementation must remain modular, typed, testable, server-controlled where privileged, and compatible with the frozen foundation.

---

# 5. Branch Rules

The Phase 2 frozen version is:

```text
Tag: ai-intelligence-foundation-v2.1.1
Commit: 83a2b9213fb91db6f501b6ab5bf0daf7a060036d
```

All new feature development must occur on a `feature/*` branch created from the explicitly approved baseline.

Required rules:

- Never develop directly on `main`.
- Never commit new work while detached at the Frozen Tag.
- Never move, replace, delete, or reuse the Frozen Tag.
- Never rewrite the Frozen Commit.
- Keep each branch scoped to its approved Milestone or Task.
- Keep Commits single-responsibility and independently reversible.
- Do not merge, push, create a Release, or create a new freeze Tag without explicit authorization.

The Frozen Tag remains the rollback point even after later feature branches advance.

---

# 6. Security Rules

Phase 2 must preserve the following security properties:

- Credentials and privileged operations remain server-side.
- The browser has no direct database write permission for AI Intelligence data.
- The Supabase Service Role remains server-only and isolated to trusted persistence or internal service boundaries.
- GitHub Token, Service Role Key, Cron Secret, session credentials, and Authorization Headers never enter client bundles, browser responses, logs, fixtures, reports, or stored failure summaries.
- Environment secrets never use a `NEXT_PUBLIC_` prefix.
- Owner isolation remains explicit in every persistence operation.
- Anonymous and non-Owner users cannot access Owner data or trigger ingestion writes.
- Browser sessions cannot replace Cron authentication for internal refresh operations.
- Failure text must be bounded and credential-safe before logging or persistence.
- External API errors must be converted to controlled internal error contracts without leaking sensitive request details.

Any change affecting authentication, authorization, secrets, RLS, Service Role access, external API headers, internal routes, or stored errors must include explicit security tests and a rollback method.

A security regression is a release blocker and must not be accepted as a known limitation.

---

# 7. Documentation Rules

Every completed Task must produce a Development Report that contains:

- Objective.
- Milestone, Task, and Sub Tasks.
- Changed Files.
- Added Files.
- Removed Files.
- Affected Layers.
- Database Impact.
- API Impact.
- Architecture Impact.
- Security Impact.
- Legacy Compatibility Impact.
- Test Result.
- Known Limitations.
- Commit Hash.
- Rollback Method.

The report must match the final Git diff and Commit history. Impact fields must explicitly state `None` when unaffected, and tests that were not run must include the reason and risk.

Documentation changes are formal project changes. They must be reviewed, tested for internal consistency, and committed under the same traceability standard as source changes.

No Task may be declared complete while required changes or reports remain uncommitted, unexplained files remain in Git status, or the report disagrees with the implementation.

---

# 8. Relationship

The two governance documents have complementary responsibilities:

- **Phase Rules:** Define what Phase 2 may do, what it must preserve, and what it must not do.
- **Development Change Tracking Rules:** Define how every approved change is decomposed, recorded, tested, committed, investigated, and rolled back.

Both documents jointly govern all AI Intelligence Center Phase 2 work. Compliance with one does not replace compliance with the other.

The governing priority is:

```text
Global Rules
>
Architecture Documents
>
Phase Development Rules
>
Task Instructions
```

Development Change Tracking Rules apply across all levels as the mandatory traceability mechanism. A lower-priority instruction must not weaken or bypass a higher-priority rule or a frozen boundary.

If two governing sources conflict or a required source is missing, implementation must pause, report the conflict, and obtain explicit direction before changing source code, APIs, infrastructure, or databases.
