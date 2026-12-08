## Story: Always consider a "summary first, detail on opening" option for dense screens

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e4-follow-ups.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 14)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **small product team member designing a dense screen such as a story map**,
I want **a summary-first option always among those considered, with a large feature collapsed by default**,
So that **the screens that look worst next to the comparison product get a real alternative, which moves Metric 1 and Meta Metric 1 (options differ in substance)**.

## Benefit Linkage

**Metric moved:** Metric 1 (primary) and Meta Metric 1.
**How:** the story map trial's favoured direction was a summary view with detail on opening. A dense screen that is only ever offered the all-detail layouts gets options that differ cosmetically.

## Architecture Constraints

- ADR-027 and ADR-011 as for dmg-s1.
- Design system rules: the option uses the project's components where they exist.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1.
- **Downstream:** none.

## Acceptance Criteria

**AC1:** Given a screen the step judges dense (it lists many items, or its content grows with the feature's size), When options are proposed, Then one of them is a summary-first option, and the step says why the screen was judged dense.

**AC2:** Given a summary-first option is shown, When a large feature is displayed in it, Then the feature is collapsed by default and opens on request, in the mock-up's own states.

**AC3:** Given a screen the step judges not dense, When options are proposed, Then no summary-first option is forced, and the step says it considered it and why it did not apply.

## Out of Scope

- The story map redesign itself, which is a separate story.
- Deciding the density threshold by a fixed number; the step gives its reason and a person can disagree.

## NFRs

- **Performance:** None identified.
- **Security:** None identified.
- **Accessibility:** collapsed regions in the mock-up are shown as keyboard operable and labelled, as WCAG 2.1 AA requires.
- **Audit:** the density judgement is saved with the options.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
