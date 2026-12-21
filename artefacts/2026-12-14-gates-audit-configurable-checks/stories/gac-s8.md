**Superseded 2026-12-21 by gac-s8a, gac-s8b and gac-s8c (re-read against what is built, split, and the real model run moved to its own owner-approved step; owner decision of 2026-12-21).**

## Story: Re-run the evaluations and keep every result

**Story ID:** gac-s8
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **refresh the evaluations on the models in use with one command and keep each result with its date and cost**,
So that **the view shows current evidence and I know what a refresh costs**.

## Benefit Linkage

**Metric moved:** Metric 1 (checks shown with a current evaluation); Meta Metric 2 (the cost of a full refresh)
**How:** Covered checks become in date, and the refresh cost is measured.

## Architecture Constraints

- Product constraint 12: model keys come from the secrets store, never a tracked file or the web process.
- Results are append-only and versioned (constraint 5).
- Injectable adapter rule (CLAUDE.md D37): an unwired stub throws, the production wiring is its own task, and a test asserts the wired behaviour.

## Dependencies

- **Upstream:** gac-s7
- **Downstream:** gac-s9, gac-s13

## Acceptance Criteria

**AC1:** Given mapped checks, When the refresh is run against a stand-in model in tests, Then each result is appended with model, date, pass mark, detection rate, tokens and cost.

**AC2:** Given no model key, When the refresh is started, Then it stops before any run and says which setting is missing.

**AC3:** Given a run fails part way, When it is restarted, Then completed results are kept and only the rest are run.

**AC4:** Given a completed refresh, When the summary is printed, Then it states total cost and elapsed time.

**AC5:** Given the story is otherwise complete, When the platform owner runs one refresh on a real model, Then its dated results, total cost and elapsed time are saved in the results store and recorded at definition of done.

## Out of Scope

- Running the refresh from the web interface.
- Setting a cost ceiling (set after the first real run).

## NFRs

- **Performance:** Elapsed time is recorded; no target until measured.
- **Security:** No key is logged or stored with results.
- **Accessibility:** Not applicable: no screen.
- **Audit:** Every run is recorded.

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
