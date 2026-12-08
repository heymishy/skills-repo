## Story: Give the approved mock-up to the stories and the coding agent, and review the built screen against it

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 10)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **small product team member whose feature adds a screen**,
I want **the stories to refer to the approved mock-up, the coding agent to receive it, and the built screen to be reviewed against it**,
So that **the screen that is built matches what was approved, which moves Metric 3 (built screen matches the approved mock-up) and Metric 1**.

## Benefit Linkage

**Metric moved:** Metric 3 (built screen matches the approved mock-up), and Metric 2 (a mock-up approved before stories).
**How:** an approved mock-up only helps if the build sees it. This story puts its path into the stories and the coding agent's instructions, and records the side-by-side review that Metric 3 counts.

## Architecture Constraints

- ADR-011: changes to the `/definition`, `/definition-of-ready` and `/definition-of-done` skill instructions need this chain.
- `product/constraints.md` item 8: the mock-up is referenced by path, not embedded in a skill file.
- Item 9: where the story has `hasDesignSystemTrack: true`, the existing H-DESIGN check still applies; this story adds to it and does not replace it.
- `.github/architecture-guardrails.md` mandates that DoR contracts must not contradict the test plan; the mock-up path is added to the contract, not an exclusion.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1 (an approved, saved mock-up), dmg-s2 (the not-found list). dmg-s7 (epic 2) supplies the offer record that AC6 reads; the rest of this story does not wait for it.
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given a feature folder with an approved mock-up, When `/definition` writes a story for that screen, Then the story names the approved mock-up's path and its list of items not found.

**AC2:** Given a story that names an approved mock-up, When `/definition-of-ready` produces the coding agent instructions, Then they include the mock-up's path and the instruction to build to it and to report any difference.

**AC3:** Given a feature with no approved mock-up, When `/definition` and `/definition-of-ready` run, Then they behave exactly as today, and skipping the design step is never treated as a defect.

**AC4:** Given a story whose screen was built from an approved mock-up, When its definition of done is written, Then it contains a side-by-side review at the same width, with each difference listed as accepted or fixed, and a verdict of match or no match.

**AC5:** Given the review, When it is recorded, Then the reviewer is someone other than the person who generated the mock-up where one exists, and otherwise the owner, and the record says which and whether that person also approved the mock-up.

**AC6:** Given a feature with an approved mock-up, When the feature is counted for Metric 2, Then approvals are counted from the saved approval and the features that add or change a screen from their design offer records (dmg-s7), not from a reviewer's recollection, a feature with no offer record is not counted, and no field is added to `.github/pipeline-state.json`.

**AC7:** Given a mock-up path that resolves outside the feature's folder, When it is about to be written into a story or an instruction, Then it is rejected and not written.

## Out of Scope

- Automatic comparison of the built screen with the mock-up. A person compares them.
- Rating the five named screens against the enterprise fork for Metric 1. That verdict is recorded at the definition of done for those screens; it is not a story.
- The structural pipeline-state field, if one is wanted (decided at Definition of Ready).

## NFRs

- **Performance:** None identified.
- **Security:** the mock-up path is validated as inside the feature's folder before it is written into an instruction (the repository's path-traversal rule).
- **Accessibility:** None identified.
- **Audit:** the review record names the reviewer, the date and the viewing width.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
