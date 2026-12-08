## Story: Offer the design step when a feature adds or changes a screen, independent of this repository's layout

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e2-reach-and-size-the-step.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (items 11 and 18)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **small product team member starting a feature**,
I want **the pipeline to offer the design step when the feature adds or changes a screen, and to let me start it myself**,
So that **UI features reach a mock-up before stories, which moves Metric 2 (UI features with an approved mock-up) in projects that do not look like this repository**.

## Benefit Linkage

**Metric moved:** Metric 2 (UI features with a mock-up approved before stories are written).
**How:** Metric 2's feedback loop says that if fewer than 3 of the first 10 UI features use the step, the first thing checked is whether the offer reaches people. An offer tied to `src/web-ui/` would reach only this repository.

## Architecture Constraints

- ADR-004: `.github/context.yml` is the single configuration source, so the optional list of user-interface paths or conventions goes there and nowhere else.
- ADR-012: the offer is decided from what the project says about itself, not from the platform's own folder layout.
- ADR-027 and ADR-011.
- `product/constraints.md` item 7: if the offer cannot be decided, one question is asked.
- `hasDesignSystemTrack` is used where the project already has it; it is not made mandatory.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.
- ADR-003 (schema first): the `context.yml` field is defined by AC7 before the offer logic reads it. The offer record `design-offer.json` is also read by dmg-s4 for the Metric 2 count.

## Dependencies

- **Upstream:** dmg-s1.
- **Downstream:** none.
- **Open check:** whether the command-line interface (`bin/skills`) can run or offer a design step today has not been verified (decisions log, 2026-12-06). It is checked as part of this story, not assumed.

## Acceptance Criteria

**AC1:** Given a feature whose discovery or stories describe a screen, or whose project lists user-interface paths or conventions in `.github/context.yml`, or whose stories carry `hasDesignSystemTrack`, When the pipeline reaches the point before stories, Then it offers the design step.

**AC2:** Given none of those sources is available, When the pipeline reaches that point, Then it asks one question, "does this feature add or change a screen?", and takes the answer.

**AC3:** Given a project whose user interface is not under `src/web-ui/`, When the offer is decided, Then no part of the decision depends on that path.

**AC4:** Given the offer is shown, When the user declines, Then the pipeline continues with no penalty, and the decline is recorded in the feature's `design-offer.json` (feature slug, date, offered, declined or accepted, and the source that triggered the offer), and a second run in the same feature reads it and does not re-offer.

**AC5:** Given the user wants the step before stories without being offered it, When they ask for it, Then it starts.

**AC6:** Given the command-line interface, When this story is delivered, Then either the CLI offers and runs the step as the skill instructions describe, or the gap is recorded in `decisions.md` with what would close it, and the web and skill routes still behave as above.

**AC7:** Given the optional list of interface paths or conventions in `.github/context.yml`, When the offer reads it, Then the field is named and shaped in the schema before it is used and documented where `context.yml` is documented, and a path outside the repository is rejected with a message and not read.

**AC8:** Given an offer is accepted or declined, the question in AC2 is answered, or the user starts the step themselves, When that happens, Then `design-offer.json` is written with the outcome, so that every feature that adds or changes a screen has a record to be counted.

## Out of Scope

- Detecting a screen change from a code diff.
- The preview pane (epic 3).
- Making the design step mandatory. Skipping is always allowed.

## NFRs

- **Performance:** the offer decision reads files already read by the pipeline and adds no model call.
- **Security:** the paths read from `.github/context.yml` are validated as inside the repository before use.
- **Accessibility:** None identified.
- **Audit:** declines and offers are recorded so Metric 2's denominator can be counted.

## Complexity Rating

**Rating:** 2
**Scope stability:** Unstable (depends on the CLI check in AC6)
