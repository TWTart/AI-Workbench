# AI Workbench Development Change Tracking Rules

Status: Active

Scope: Entire AI Workbench project

Purpose: Establish a durable, auditable, and reversible change-tracking system for all future feature work, bug fixes, architecture changes, infrastructure changes, and database changes.

Every change must be traceable to its Milestone, Task, Sub Task, changed files, Commit Hash, database impact, API impact, security impact, test result, and rollback method.

---

# 1. Development Unit Hierarchy

All development work must follow this hierarchy:

```text
Milestone
↓
Task
↓
Sub Task
↓
Commit
```

Definitions:

- **Milestone:** A versioned delivery boundary with a defined scope and acceptance criteria.
- **Task:** A reviewable development objective within one Milestone.
- **Sub Task:** The smallest independently manageable implementation unit within one Task.
- **Commit:** A single-responsibility, reviewable, and independently reversible change.

Every Task must be split into small development units before implementation begins. Each Sub Task must have a clear objective, affected layers, expected files, test plan, and rollback method.

Example:

```text
Milestone 2.1.2

Task 2.1.2-A

Sub Tasks:
A1 GitHub API Client
A2 Authentication
A3 Fetch Pipeline
A4 Data Normalizer
A5 Persistence Integration
```

Each Commit must identify the Task or Sub Task it implements in the corresponding change record. A Commit must not silently combine work from unrelated Tasks or Sub Tasks.

---

# 2. Commit Rules

All Commits must be:

- Single responsibility.
- Clearly described.
- Independently reviewable.
- Independently testable where practical.
- Independently reversible without unrelated data or code loss.

Recommended Commit prefixes:

```text
feat(ai-intelligence):
fix(ai-intelligence):
chore(ai-intelligence):
docs(ai-intelligence):
```

Other Centers must use an equivalent scoped prefix that identifies the affected module.

Commit messages must describe the delivered outcome. When one Task requires multiple Commits, each Commit must map to one Sub Task or one narrowly scoped corrective change.

The following are prohibited:

- Large mixed changes with multiple unrelated responsibilities.
- Meaningless messages such as `update`, `changes`, `fix stuff`, or `work in progress` on formal development history.
- One Commit containing unrelated features, fixes, refactors, or documentation changes.
- Mixing source changes with unrelated formatting or generated-file churn.
- Rewriting or moving a frozen Tag to include later changes.

Before committing, the author must review the staged file list and staged diff, confirm the scope, and record the relevant test result.

---

# 3. Change Record Requirement

Every completed Task must produce a Development Change Record. The record must be created after the implementation Commits are known and must itself be committed as a documentation change when stored in the repository.

Recommended location:

```text
docs/change-records/<milestone>/<task-id>.md
```

Each record must contain:

```text
Task Name
Objective
Milestone
Task ID
Sub Tasks
Changed Files
Added Files
Removed Files
Database Impact
API Impact
Architecture Impact
Security Impact
Affected Layers
Testing Result
Known Limitations
Commit Hash
Rollback Method
```

Rules:

- `Changed Files`, `Added Files`, and `Removed Files` must list actual repository paths.
- `Commit Hash` must list every implementation Commit belonging to the Task; do not use only a branch name or Tag.
- Impact sections must explicitly state `None` when there is no impact.
- Testing results must name the checks performed and record pass, failure, or not-run status.
- A failed or skipped test must include its reason and resulting risk.
- Known limitations must not be omitted; use `None known` only after review.
- Rollback instructions must identify the Commit or Migration reversal sequence and any data-safety considerations.

The final Task report and Git history must agree. Any discrepancy must be resolved before the Task is accepted or frozen.

---

# 4. Layer Impact Tracking

Every Task and Sub Task must declare which system layers it affects:

- **Frontend Layer:** Routes, pages, layouts, components, client state, styling, and browser behavior.
- **API Layer:** Route handlers, request/response contracts, authentication boundaries, and external API clients.
- **Service Layer:** Domain logic, orchestration, adapters, normalization, repositories, and background jobs.
- **Database Layer:** Schema, tables, columns, constraints, indexes, functions, policies, types, and persisted data.
- **Infrastructure Layer:** Deployment, Cron, environment variables, build configuration, CI, hosting, and observability.

The change plan and final record must both state:

- Affected layers.
- Reason each layer is affected.
- Files or resources changed in each layer.
- Cross-layer data or control flow changes.
- Layers explicitly verified as unaffected when that boundary is important.

Unplanned layer expansion requires a plan update and approval before implementation continues.

---

# 5. Database Change Tracking

Every database change must be implemented through a version-controlled Migration and recorded with:

- Migration file path.
- Reason for the change.
- Affected tables, views, functions, triggers, indexes, constraints, grants, or RLS policies.
- Exact schema change.
- Data migration or backfill behavior.
- Forward verification procedure.
- Rollback method and data-loss risk.
- Generated or manually synchronized database type impact.

Direct database modification without a Migration record is prohibited.

Additional requirements:

- Migration files must be additive and backward compatible whenever practical.
- Existing data must not be deleted, rewritten, or reclassified without explicit approval and a recovery plan.
- Manual Preview or Production operations must be documented with the operator, environment, reason, and verification result.
- Database types must be synchronized when schema changes affect application contracts.
- RLS, grants, owner scoping, idempotency, and rollback behavior must be tested in proportion to risk.
- A frozen database boundary must not be changed by later Milestones without a new approved Migration and change record.

---

# 6. Bug Investigation Procedure

All bug investigations must follow this traceable sequence:

```text
Problem
↓
Affected Module
↓
Recent Changes
↓
Commit History
↓
Change Record
↓
Fix / Rollback
```

The investigation must record:

1. Observable symptoms and reproduction conditions.
2. Affected module, environment, version, and data boundary.
3. Recent relevant Tasks, Sub Tasks, and changed files.
4. Candidate and confirmed Commit Hashes.
5. Related Development Change Records.
6. Root cause and security or data impact.
7. Decision to fix forward or roll back.
8. Regression tests and verification results.

Emergency fixes remain subject to this procedure. Urgency may shorten the initial record, but the complete record must be restored before the fix is accepted or frozen.

---

# 7. No Hidden Changes

The following are prohibited:

- Unrecorded modifications.
- Temporary or debugging code entering a formal development branch.
- Test-only behavior leaking into production code.
- Test fixtures, mocks, or generated data polluting production data paths.
- Unexplained generated-file changes.
- Manual database changes without a Migration and operation record.
- Secrets, tokens, credentials, or private environment values in source, logs, fixtures, reports, or Commit history.
- Local-only fixes that are required for the project to build or run but are absent from version control.

All formal changes must be:

```text
Documented + Reviewed + Tested + Committed
```

Before Task completion, the author must verify:

- Git status contains no unexplained files.
- Every changed file belongs to an approved Sub Task.
- Generated files are identified and reproducible.
- Test files remain isolated from production runtime behavior.
- Database and external operational changes are recorded.
- The Development Change Record matches the final diff and Commit history.

No Task may be declared complete while hidden, unexplained, or uncommitted required changes remain.
