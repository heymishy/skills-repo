## Story: List what was not found, and never draw a guess

**Epic reference:** `artefacts/2026-12-06-design-mockup-generation/epics/dmg-e1-approved-mockup-skeleton.md`
**Discovery reference:** `artefacts/2026-12-06-design-mockup-generation/discovery.md` (items 7 and 8)
**Benefit-metric reference:** `artefacts/2026-12-06-design-mockup-generation/benefit-metric.md`

## User Story

As a **small product team member approving a mock-up**,
I want to **be told what the mock-up contains that the code did not show, and be refused a guess when the input is not enough**,
So that **an approved mock-up is not a plausible-looking generic screen, which protects Metric 3 (built screen matches the approved mock-up) and Metric 1**.

## Benefit Linkage

**Metric moved:** Metric 3 (built screen matches the approved mock-up).
**How:** the discovery names "a plausible-looking but generic mock-up could be approved" as a risk. A list of everything invented, and a refusal when nothing real supports a drawing, keeps invented behaviour from reaching the coding agent unannounced.

## Architecture Constraints

- ADR-027: skill-instruction change only.
- ADR-011: needs this chain.
- `product/constraints.md` item 10: a person approves before it guides any build; the unfound list is part of what they approve.
- Verification of skill behaviour (decision of 2026-12-07 in `decisions.md`): a recorded fixture run of the step against one small sample feature, checked against a short checklist of expected outputs, plus a structural check on the skill text like the existing skill-contract checks.

## Dependencies

- **Upstream:** dmg-s1 (the run and the approval record).
- **Downstream:** dmg-s4 passes the list on to the coding agent.

## Acceptance Criteria

**AC1:** Given a chosen option that shows content or behaviour not found in the screen's code or the feature's artefacts, When the user is asked to approve, Then the step first lists each such item, and the approval cannot be recorded until the list has been shown.

**AC2:** Given an item on that list is new behaviour, not just new layout, When the list is shown, Then that item is flagged as needing its own story.

**AC3:** Given the code and the description together do not let the step name the screen's purpose, its main data fields and its main action, When the step would otherwise draw options, Then it says what is missing, asks for it, and draws nothing until it has it.

**AC4:** Given a mock-up with sample data, When sample data is used, Then it takes its shape from the user's own artefacts, and anything invented is marked as sample on the list.

**AC5:** Given an approval record, When it is saved, Then the list of items not found is saved with it, including an explicit "none" when there were none.

**AC6:** Given the person supplies the missing part after the refusal, When the step has it, Then it continues and draws options.

## Out of Scope

- Defects found in the existing screen's code. Those are listed as separate work (dmg-s12).
- Deciding whether the new behaviour is wanted. A person decides at approval.
- Automatic checks that the list is complete; a reviewer judges it.

## NFRs

- **Performance:** None identified.
- **Security:** the list quotes the screen's names and fields, not secrets; text read from the repository is not copied into instructions (dmg-s3).
- **Accessibility:** None identified beyond what the skill text itself requires.
- **Audit:** the list is saved with the approval.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
