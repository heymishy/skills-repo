## Story: The operator switches the scope and floor checks to blocking

**Story ID:** acg-s6
**Epic reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/epics/acg-e1.md`
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **turn each check from report-only to blocking by a setting on master**,
So that **a violation stops a merge once I trust the check**.

## Benefit Linkage

**Metric moved:** M1: claimed controls that act on a seeded violation; M2: README assurance statements that are untrue; M3: honest pull requests wrongly failed
**How:** Gets M1 to 3 of 3, gates the switch on M3, and keeps the README true afterwards.

## Architecture Constraints

- ADR-004: one setting per check in `.github/context.yml`.
- ADR-009 and ADR-010: the evaluating job keeps read-only repository permission.
- The check's code, settings and inputs that decide a verdict are read from the base branch, as `gic-s1` did, so a pull request cannot change the check that judges it.

## Dependencies

- **Upstream:** acg-s3, acg-s4, acg-s5
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given a check set to blocking on the base branch, When a pull request violates it, Then the "Run assurance gate" job fails and names the violation.

**AC2:** Given a check absent or set to report-only on the base branch, When a pull request violates it, Then the job passes and reports it.

**AC3:** Given a pull request that changes the setting in its own copy, When the gate runs, Then the base branch value applies.

**AC4:** Given the report-only results, When the operator asks for a summary, Then it lists each would-be failure per check over the last 20 code-changing pull requests, for marking legitimate or not.

**AC5:** Given the settings and checks as delivered, When the README is compared with them, Then it says which checks block, which only report and which floors are not machine-checked.

## Out of Scope

- Deciding when to switch: that is the operator's call under M3.
- Making any other job a required check.

## NFRs

- **Performance:** The summary runs in under 2 minutes.
- **Security:** Only a change merged to master changes a mode.
- **Accessibility:** None identified — no user interface.
- **Audit:** The mode in force is written to the trace.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
