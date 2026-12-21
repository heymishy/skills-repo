**Superseded 2026-12-21 by gac-s5a and gac-s5b** (owner decision of 2026-12-21: refresh against what is built; the story was re-read against master and split because it was too large to build in one sitting; see `reference/gac-s5-s17-owner-confirmations.md`). The text below is the 2026-12-16 version, kept for the record.

## Story: Show the status of a piece of work on the same diagram, linked from every stage

**Story ID:** gac-s5
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **follow a link from any stage and see where this piece of work is, which checks were applied and what is still to come**,
So that **I can verify what governed this work**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 3 (a person who did not build it can understand the view); Metric 4 (people open the view and come back)
**How:** It turns the general picture into evidence about real work, which is what brings people back.

## Architecture Constraints

- Design system: follows `DESIGN.md` including its 768px rule; the story sets `hasDesignSystemTrack: true`. Server-rendered through `renderShellWithNav`.
- MC-SEC-01 (mandatory security constraint): no user or tenant supplied text reaches the page unsanitised.
- MC-A11Y-01 and MC-A11Y-02: keyboard reachable; colour is never the only signal.
- ADR-002: a passed gate is shown from its evidence field or recorded result, never inferred from the stage name alone.

## Dependencies

- **Upstream:** gac-s2, gac-s4
- **Downstream:** gac-s15

## Acceptance Criteria

**AC1:** Given any stage screen of a piece of work, When the person follows the status link, Then the diagram opens with that work's current stage highlighted and marked in words.

**AC2:** Given a passed stage with recorded results, When its gate is selected, Then each check that ran and its result are listed, including failures under warns-only.

**AC3:** Given a passed stage with no recorded results, When it is shown, Then it reads "passed, checks not recorded".

**AC4:** Given a short-track piece of work, When the view is shown, Then review reads as not applicable and not as passed.

**AC5:** Given a person from another tenant, When they request this work's status, Then they receive nothing about it.

## Out of Scope

- Back-filling old results.
- Sharing a status view with people without an account.

## NFRs

- **Performance:** Loads in under 2 seconds on staging.
- **Security:** Tenant isolation is tested.
- **Accessibility:** Current, passed and still to come are shown in words and shapes.
- **Audit:** None identified.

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
