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

- ADR-028: the width list is built in one place, shared by the standalone file (dmg-s1) and the pane (dmg-s9).
- ADR-027: the pane part is application code under `src/web-ui/`.
- Design system: mandatory 768 pixel responsive behaviour per pattern.
- Sandbox recipe from dmg-s9 is unchanged by this story.

## Dependencies

- **Upstream:** dmg-s1 and dmg-s9.
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given the screen's real width is known from its code, its layout rules or the person, When the preview is shown, Then it offers that width as well as full and phone width, labelled with the width in pixels.

**AC2:** Given the real width cannot be determined, When the preview is shown, Then it says so, asks the person once, and shows the default widths until answered.

**AC3:** Given the real width is shown in the standalone file and in the pane, When the same mock-up is opened in both, Then the same widths are offered.

## Out of Scope

- Responsive behaviour of the built screen itself.
- Any new sandbox option for the frame.

## NFRs

- **Performance:** switching width does not reload the mock-up from the server.
- **Security:** the frame's sandbox and policy are unchanged.
- **Accessibility:** width controls are keyboard operable and labelled.
- **Audit:** the width used for the approval is saved with it.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
