## Story: Switch a web check from warning to blocking

**Story ID:** gac-s6
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **platform owner**,
I want to **switch each newly run check to blocking for everyone when its failure rate looks right**,
So that **the diagram can truthfully say the check blocks**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs)
**How:** The mode shown on the diagram is the mode in force.

## Architecture Constraints

- ADR-013 (architecture decision record 13): rules are read and applied only in the shared governance package (`src/enforcement/`); no surface reimplements them.
- Product constraint 2: a switch can tighten, never weaken.
- The mode is configuration read by every surface.
- The platform owner is identified by platform configuration, separate from the tenant `admin` role in `require-admin.js`.

## Dependencies

- **Upstream:** gac-s4
- **Downstream:** gac-s11

## Acceptance Criteria

**AC1:** Given a check in warns-only mode, When the diagram or status view shows it, Then it is labelled "warns only".

**AC2:** Given recorded results for a check, When the platform owner asks for its failure rate, Then the number of runs, the number of failures and the period are shown.

**AC3:** Given the platform owner switches a check to blocking on the platform owner's settings page, When a stage with a failing artefact is next confirmed, Then it is blocked, the mode is read from the stored platform setting and the diagram no longer says "warns only".

**AC4:** Given a tenant administrator or any other person who is not the platform owner, When they try to change the mode, Then the change is refused and recorded.

## Out of Scope

- A tenant switching to blocking earlier (added with gac-s11).
- Automatic switching on a threshold.

## NFRs

- **Performance:** None identified.
- **Security:** Only the platform owner can change the mode.
- **Accessibility:** The label is text, not colour only.
- **Audit:** Each mode change is recorded with who and when.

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
