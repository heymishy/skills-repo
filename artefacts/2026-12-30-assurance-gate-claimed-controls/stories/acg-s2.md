## Story: CI identifies the story a pull request delivers, without guessing

**Story ID:** acg-s2
**Epic reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/epics/acg-e1.md`
**Discovery reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-30-assurance-gate-claimed-controls/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **have CI name the one story each pull request delivers, or say it cannot**,
So that **later checks judge a pull request against the right sign-off**.

## Benefit Linkage

**Metric moved:** M1: claimed controls that act on a seeded violation
**How:** Without a reliable story identity neither the scope check nor the floor check can fail a pull request fairly.

## Architecture Constraints

- ADR-012 (platform-agnostic): identification takes a branch name and description text as inputs and does not depend on one vendor's API.
- ADR-013: the logic lives in `src/enforcement/`.
- The check's code, settings and inputs that decide a verdict are read from the base branch, as `gic-s1` did, so a pull request cannot change the check that judges it.

## Dependencies

- **Upstream:** None
- **Downstream:** acg-s3, acg-s4

## Acceptance Criteria

**AC1:** Given a branch name containing exactly one story ID that exists on the base branch (current styles such as `sarm-s2a` and older styles such as `wuce.14`), When the gate runs, Then it reports that story and records it in the trace.

**AC2:** Given a branch with no story ID and a pull request description whose `**Story:**` line names one existing story, When the gate runs, Then it reports that story.

**AC3:** Given the branch name and the description name different stories, When the gate runs, Then it reports a conflict naming both and identifies neither.

**AC4:** Given neither names a story that exists on the base branch, When the gate runs, Then it reports no story and does not choose one from pipeline state.

**AC5:** Given a story that reached definition of done on the base branch, When a pull request names it, Then the gate reports it cannot be used.

## Out of Scope

- Failing any pull request — this story only identifies and reports.
- Changing how the audit comment chooses which feature artefacts to collect.

## NFRs

- **Performance:** Adds under 5 seconds to the gate job.
- **Security:** Branch name and description are untrusted input: never executed or interpolated into a shell command.
- **Accessibility:** None identified — no user interface.
- **Audit:** The identified story, or the reason none was, is written to the trace.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
