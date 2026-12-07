## Story: Choose a full run or a light run, and see which was used

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e2-reach-and-size-the-step.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 17)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **solo engineer watching the cost of a run**,
I want to **choose at the start between a full run with research and a lighter run without it**,
So that **I can keep the time to an approved mock-up down (Metric 4) and the credit cost affordable (Meta Metric 2) when the screen does not need research**.

## Benefit Linkage

**Metric moved:** Metric 4 (time to an approved mock-up) and Meta Metric 2 (cost of a full first pass).
**How:** the clarified answer on cost was "the full run on the first pass, with a lighter run as a choice". The Metric 4 feedback loop names "make the light run the default" as the fallback if the median is over 30 minutes; this story makes that a choice available from the start.

## Architecture Constraints

- ADR-027 and ADR-011 as for dmg-s1.
- One question at a time (`product/constraints.md` item 7): the depth question is asked once, at the start, with a stated default.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1 and dmg-s5.
- **Downstream:** dmg-s8 records the depth.

## Acceptance Criteria

**AC1:** Given the design step starts, When it asks how to run, Then it offers the full run and the light run in one question, says in a sentence what each costs and skips, and states that the full run is the default.

**AC2:** Given the full run is chosen, When the step runs, Then the design spike runs and options are proposed as in dmg-s1.

**AC3:** Given the light run is chosen, When the step runs, Then the spike is skipped, options are proposed from the intent, the screen and the user's design system, and the options say that no research was done.

**AC4:** Given a revision after a choice in either run, When it runs, Then it edits the chosen option and does not run or re-run the research.

**AC5:** Given either run, When the step is shown to the user and when the approval is saved, Then the depth used is visible in both.

## Out of Scope

- Choosing the depth automatically from the screen's complexity.
- Any change to how the full run researches (dmg-s1).
- A third depth, such as options only from existing mock-ups.

## NFRs

- **Performance:** the light run is expected to be materially quicker than the full run; the actual difference is measured by dmg-s8, not assumed.
- **Security:** the light run still applies dmg-s3's rules to everything it reads.
- **Accessibility:** None identified.
- **Audit:** depth is recorded with the approval (dmg-s8).

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
