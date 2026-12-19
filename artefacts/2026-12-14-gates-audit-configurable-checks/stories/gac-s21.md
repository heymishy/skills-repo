## Story: Make runAndRecord throw when it is called without rules for a checked stage

**Status: placeholder. NOT ready for /test-plan** (no review yet). It records the decision the owner approved on 2026-12-19 as item A2 in `reference/gac-s10-group2-owner-confirmations.md`. The slug follows the repo's `gac-sNN` convention; the descriptive name the owner used is `gac-s10-runandrecord-requires-rules`.

**Story ID:** gac-s21
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want **`runAndRecord` to refuse to run when a checked stage is given no rules**,
So that **a recorded row can never carry empty rule file columns that look like rows from before rule files existed**.

## Decision and consequence

The owner approved: `runAndRecord` (in `src/web-ui/modules/gate-check-results.js`, merged in gac-s4 and extended by gac-s10b2a) throws when called without `rules` for a checked stage. This CHANGES MERGED CODE AND MERGED TESTS: gac-s10b2a deliberately leaves the current behaviour alone and writes no test for it (its test T54 is reserved for this). The journey handler cannot reach the case (the stage list excludes unchecked stages before saving); only a direct caller can. The story must list every existing caller and test that passes no `rules` and update each explicitly in its own contract.

## Criteria (draft, to be reviewed when picked up)

**AC-a:** Given a checked stage and no `rules`, When `runAndRecord` is called, Then it throws an error naming the missing argument and writes no row.

**AC-b:** Given an unchecked stage, When it is called without `rules`, Then behaviour is unchanged.

**AC-c:** Given every existing caller and test, When the suite runs, Then each either passes `rules` or expects the throw.

## Dependencies

- **Upstream:** gac-s10b2a (merged first)
- **Downstream:** none

## Complexity Rating

**Rating:** 1 (expected). **Scope stability:** Stable.
