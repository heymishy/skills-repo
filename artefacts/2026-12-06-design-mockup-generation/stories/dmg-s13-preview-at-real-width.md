## Story: Show the preview at the width the screen really has

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e4-follow-ups.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 16)
**Domain:** [web-ui]
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **solo engineer judging a mock-up of a screen that sits in a half-width pane**,
I want **the preview to show the screen at the width it really has, as well as full and phone width**,
So that **I judge the mock-up as it will look when built, which moves Metric 3 (built screen matches the approved mock-up)**.

## Benefit Linkage

**Metric moved:** Metric 3 (built screen matches the approved mock-up).
**How:** a screen approved at full width can look different at the half width it is actually shown at. Judging at the real width removes that source of "does not match".

## Architecture Constraints

- ADR-028: the saved mock-up file is the single source of the width list. It declares its widths (dmg-s1 AC11) and the pane reads them from it and builds none of its own.
- ADR-027: the pane part is application code under `src/web-ui/`.
- Design system: mandatory 768 pixel responsive behaviour per pattern.
- Sandbox recipe from dmg-s9 is unchanged by this story.
- Layout-dependent ACs (AC1 and AC3) are classified at Definition of Ready: the pane's frame width is asserted in the automated browser test that dmg-s9 already needs.

## Dependencies

- **Upstream:** dmg-s1 and dmg-s9.
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given the screen's real width is known from its code, its layout rules or the person, When the preview is shown, Then it offers that width as well as full and phone width, labelled with the width in pixels; when the sources disagree, the person's answer wins, then the layout rules, then the code.

**AC2:** Given the real width cannot be determined, When the preview is shown, Then it says so, asks the person once, and shows the default widths until answered.

**AC3:** Given a saved mock-up that declares its widths, When it is opened in the pane, Then the pane offers exactly the widths the file declares.

**AC4:** Given an approval, When it is saved, Then the width used is saved with it in the record from dmg-s8.

## Out of Scope

- Responsive behaviour of the built screen itself.
- Any new sandbox option for the frame.

## NFRs

- **Performance:** switching width does not reload the mock-up from the server.
- **Security:** the frame's sandbox and policy are unchanged.
- **Accessibility:** width controls are keyboard operable and labelled.
- **Audit:** the width used for the approval is saved with it.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable
