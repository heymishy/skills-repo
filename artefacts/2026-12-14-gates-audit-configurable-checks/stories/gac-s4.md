## Story: Run the rule checks in the web interface and record every result

**Story ID:** gac-s4
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **have each rule check that applies to a stage run when the stage is confirmed in the web interface, with its result saved**,
So that **what the view says was applied is what actually ran**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs)
**How:** Without recorded results the status view cannot truthfully claim a check ran.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.
- Injectable adapter rule (CLAUDE.md D37): an unwired stub throws, the production wiring is its own task, and a test asserts the wired behaviour.
- New results store is append-only (product constraint 5).
- Existing pass and fail logic is not changed.
- Each check's mode (warns only or blocking) is read from `governance/check-modes.json`: every web stage starts as warns only except definition of ready, which blocks as today. gac-s6 builds the switch.
- The pages and notes that describe what the web interface enforces (`governance/check-list.json`, the gates view) are updated with this story so they stay true.
- The web interface and the command line call the same validators: `validate()` in `src/enforcement/cli-outer-loop.js`, extended to return a result for each check. `evaluateGate` in `src/enforcement/governance-package.js` checks recorded statuses only and is not the entry point. Today the validators stop at the first failure.
- Stages in scope are those the web journey confirms, ending at definition of ready. Review has no code check. Branch complete and definition of done are not part of the web journey.

## Dependencies

- **Upstream:** gac-s1
- **Downstream:** gac-s5, gac-s6

## Acceptance Criteria

**AC1:** Given the discovery, benefit-metric, definition, test-plan or definition-of-ready stage is confirmed in the web interface, When its rule checks run, Then each check's name, result, time and rule version are saved against that piece of work.

**AC2:** Given a newly run check fails and is in warns-only mode, When the stage is confirmed, Then the failure is shown and saved and the person can continue.

**AC3:** Given Definition of ready fails, When it is confirmed, Then it is blocked exactly as today.

**AC4:** Given saving a result fails, When the stage is confirmed, Then the person is told the result was not recorded and the view does not show the check as passed.

**AC5:** Given the same artefact, When it is checked from the command line and from the web interface, Then both give the same result for each check.

**AC6:** Given a check does not run because an earlier check failed or does not apply, When results are saved, Then it is recorded as "not run" and never as passed.

**AC7:** Given the validators are changed to report each check, When the existing validator tests run, Then every overall pass or fail verdict is the same as before.

**AC8:** Given the web server starts in production mode, When two different journeys each confirm a stage, Then each journey's results are saved by the database-backed store and read back as its own, wired in `server.js`; an unwired store throws instead of returning an empty list.

## Data model

```
---CANVAS-JSON: {"type":"data-model","title":"As designed: Data model","content":{"mermaid":"erDiagram\n    GATE_CHECK_RESULTS {\n        uuid id PK\n        text tenant_id\n        text feature_slug\n        text story_id\n        text stage\n        text check_id\n        text result\n        text mode\n        text rule_version\n        text actor\n        timestamptz recorded_at\n    }"}}---
```

A new table. The existing gate-confirm trace (`workspace/traces/<feature>.trace.jsonl`, hash chained) was considered: in production it writes a file on the server's own disk, which is not durable and not shared, so it is not extended. Rows are only ever added (product constraint 5).

## Out of Scope

- Switching any check to blocking (gac-s6).
- Results for stages completed before this story.

## NFRs

- **Performance:** Adds under 2 seconds to stage confirmation.
- **Security:** Results are scoped to the tenant.
- **Accessibility:** The warning is readable by a screen reader.
- **Audit:** Every run is recorded with time and actor.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
