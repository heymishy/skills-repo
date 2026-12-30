## Story: The gate reports files changed outside the signed-off list

**Story ID:** acg-s3
**Epic reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/epics/acg-e1.md`
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **see every file a pull request changes that its sign-off did not allow**,
So that **scope widening is visible before I merge**.

## Benefit Linkage

**Metric moved:** M1: claimed controls that act on a seeded violation; M3: honest pull requests wrongly failed
**How:** Acts on a seeded out-of-scope change and starts collecting the report-only results M3 needs.

## Architecture Constraints

- ADR-008: the definition of ready (DoR) contract file list is binding before merge; this story gives it a check.
- ADR-003 (schema first): the machine-readable list format is defined in the template and skill before anything reads it.
- ADR-004: the mode setting lives in `.github/context.yml`.
- ADR-013: the check lives in `src/enforcement/`.
- The check's code, settings and inputs that decide a verdict are read from the base branch, as `gic-s1` did, so a pull request cannot change the check that judges it.

## Dependencies

- **Upstream:** acg-s2
- **Downstream:** acg-s6

## Acceptance Criteria

**AC1:** Given the DoR template and skill, When a story is signed off, Then its contract carries a list of allowed files and folder patterns under one named heading in a format a script reads.

**AC2:** Given an identified story whose contract on the base branch has a list, When the pull request changes a file the list does not allow, Then the gate names each such file and, in report-only mode, the job still passes.

**AC3:** Given a pull request that adds a path to its own copy of the contract and changes that path, When the gate runs, Then the path is still reported as outside the list.

**AC4:** Given changes only to bookkeeping files (`artefacts/`, `workspace/`, `.github/pipeline-state.json`, documentation), When the gate runs, Then nothing is reported.

**AC5:** Given no story is identified and the pull request changes anything under `src/`, `scripts/`, `tests/`, `skills/`, `templates/`, `standards/` or `.github/` other than pipeline state, When the gate runs, Then it reports a scope failure; documentation-only changes are not reported.

**AC6:** Given an identified story whose contract has no list, When the gate runs, Then it reports "no file list — not checked", never a pass.

## Out of Scope

- Blocking a merge (acg-s6).
- Adding lists to contracts already signed off.

## NFRs

- **Performance:** Adds under 10 seconds to the gate job.
- **Security:** Patterns cannot match outside the repository; a pattern that allows everything is refused and reported.
- **Accessibility:** None identified — no user interface.
- **Audit:** Mode, verdict and offending files are written to the trace.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
