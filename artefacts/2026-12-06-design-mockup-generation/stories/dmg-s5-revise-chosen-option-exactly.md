## Story: Revise the chosen option exactly, with stable option names

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (item 13)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **solo engineer refining a chosen option**,
I want **each change to edit the option I picked, never redraw it, and each option to keep a name I can refer back to**,
So that **I reach an approved mock-up in few rounds of change, which moves Metric 4 (time to an approved mock-up, no more than 3 change rounds) and keeps Metric 1 honest**.

## Benefit Linkage

**Metric moved:** Metric 4 (time from describing a screen to an approved mock-up, and change rounds).
**How:** during the trial a design the operator had picked as their favourite was silently redrawn and lost. Editing exactly, and never re-running the research for a revision, keeps rounds few and cheap.

## Architecture Constraints

- ADR-027: skill-instruction change; the saved files are plain files in the feature folder.
- ADR-011: needs this chain.
- The feature's `decisions.md` entry of 2026-12-06, "A chosen design is carried forward exactly", is the decision this story implements.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1 (the revision path it started).
- **Downstream:** dmg-s6 (revisions never re-run research) reuses this.

## Acceptance Criteria

**AC1:** Given options have been shown, When they are saved, Then each has a stable name and its own saved standalone file, named by that name, that stays the same for the life of the feature, and later messages can refer to an option by that name.

**AC2:** Given a chosen option and a change request, When the change is applied, Then the previous copy is kept, a new copy is saved named with the option's stable name and a revision number, and the step prints a list of what changed.

**AC3:** Given the new copy, When it is compared line by line with the previous copy, Then every changed region maps to a line of the printed list of changes, and any region that does not is reported to the user.

**AC4:** Given a revision, When it runs, Then it does not re-run the design spike and does not re-propose the options.

**AC5:** Given the user asks to see an earlier version or an option not chosen, When they name it, Then the saved copy is shown as it was, unchanged.

## Out of Scope

- Editing by dragging or clicking on the mock-up. Changes are requested in plain words.
- Merging two options into one, which is a new option and a new run.
- Version history beyond the saved copies in the feature folder.

## NFRs

- **Performance:** a revision costs materially less than a full first pass; the cost is recorded (dmg-s8).
- **Security:** the same rules as dmg-s1: no network, no writing by the generating step.
- **Accessibility:** None identified beyond dmg-s1.
- **Audit:** every revision is a saved file, so the chain of change is on disk.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
