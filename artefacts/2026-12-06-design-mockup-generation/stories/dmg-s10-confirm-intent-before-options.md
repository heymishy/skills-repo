## Story: Let the person confirm the intent before any option is drawn

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e4-follow-ups.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 12)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **solo engineer**,
I want **to confirm or correct the intent the options will be judged against before any option is drawn, and be asked only when there is something to ask**,
So that **options are not drawn against a misread intent, which keeps Meta Metric 1 (options differ in substance) and Metric 4 (change rounds) healthy**.

## Benefit Linkage

**Metric moved:** Meta Metric 1 (options differ in substance) and Metric 4 (change rounds).
**How:** the first trial run ignored the feature's intent and produced options that could not be judged. Confirming the intent first removes a whole round of change.

## Architecture Constraints

- ADR-027 and ADR-011 as for dmg-s1.
- `product/constraints.md` item 7: one question at a time, and no question when there is nothing to ask.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1 (the intent statement it already prints).
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given the intent the step has read is ambiguous, conflicting or missing, When the step is about to draw options, Then it asks the person to confirm or correct it first, one question at a time.

**AC2:** Given the intent is clear and consistent across the discovery, decisions and earlier artefacts, When the step is about to draw options, Then it does not ask, and prints what it read in a collapsed form that the person can open.

**AC3:** Given the person corrects the intent, When options are drawn, Then they are judged against the corrected intent and the correction is saved with the approval.

## Out of Scope

- Rewriting the feature's discovery from the correction. The correction is saved with the mock-up only.
- Detecting ambiguity with a model call of its own; the step uses what it already read.

## NFRs

- **Performance:** None identified.
- **Security:** the correction is treated as data like every other input.
- **Accessibility:** None identified.
- **Audit:** the correction is saved with the approval.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
